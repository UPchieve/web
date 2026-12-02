import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import Case from 'case'
import { isEmpty } from 'lodash-es'
import { useUserStore } from '@/stores/user'
import LoggerService from '@/services/LoggerService'
import errorFromHttpResponse from '@/utils/error-from-http-response'
import SessionService from '@/services/SessionService'
import type { PresessionSurveySubmission } from '@/services/NetworkService'
import { useNotificationsStore } from '@/stores/notifications'
import { useDirectMessagesStore } from '@/stores/direct-messages'
import { useAmericaCountsVolunteerStore } from '@/stores/america-counts-volunteer'
import type {
  ChatBotMessage,
  CurrentSessionPublic,
  SessionMessage,
  PendingMessage,
  SessionUserInfoPublic,
  UserMessage,
  VolunteerPublicProfileInfoShared,
} from '@/types/sessions'

const SESSION_REQUEST_COOLDOWN_MS = 1000 * 60 * 5 // 5 minutes
const ONE_MINUTE_IN_MS = 1000 * 60

export type LatestSession = {
  id?: string
  createdAt: Date | string
  endedAt?: Date | string | null
  endedByUserId?: string
  volunteerId?: string
}

type Zwibbler = {
  save(data: { format: 'image/jpeg' | 'image/png' }): string
}

export type SessionState = Omit<CurrentSessionPublic, 'messages'> & {
  messages: SessionMessage[]
  pendingMessages: PendingMessage[]
}

export type SessionStatus = {
  text: string
  class: string
}

type JourneySessionData = {
  dropdownLabel: string
  key: string
  stepNumber: number
  title: string
  subject: string
}

export const useSessionStore = defineStore('session', () => {
  const isPartnerOnline = ref(false)
  const latestSession = ref<LatestSession>()
  const cooldownMinutes = ref(0)
  const journeySessionData = ref<JourneySessionData>()
  // shallowRef: a third-party whiteboard instance that must not be made reactive.
  const zwibbler = shallowRef<Zwibbler | null>(null)

  // TODO: Add a union for `null`. We'll start moving to `null`
  // instead of an empty object
  const session = ref<SessionState | Record<string, never>>({})
  const isFirstDashboardVisit = ref(false)
  const presessionSurvey = ref<PresessionSurveySubmission | null>(null)
  const unreadChatMessageIndices = ref<number[]>([])
  const chatSessionId = ref<string | null>(null)
  const hadASession = ref(false)
  const prevSessionSubject = ref('')
  const sessionIsEnding = ref(false)
  const fetchingSessionPromise = ref<Promise<void> | null>(null)

  const hasCooldown = computed(() => cooldownMinutes.value > 0)

  const sessionPath = computed(() => {
    const { type, subTopic, _id } = session.value
    return `/session/${Case.kebab(type)}/${Case.kebab(subTopic)}/${_id}`
  })

  const sessionPartner = computed((): SessionUserInfoPublic | null => {
    const currentSession = session.value
    if (!currentSession || isEmpty(currentSession)) {
      return null
    }

    const userId = useUserStore().user.id
    const isSessionStudent =
      (currentSession.studentId || currentSession.student.id) === userId
    if (isSessionStudent) {
      // partner must be the coach
      return currentSession.volunteer ?? null
    } else {
      return currentSession.student
    }
  })

  const roleInCurrentSession = computed(() => {
    if (!session.value?.id) return undefined
    const studentId = session.value?.student?.id
    return studentId === useUserStore().user.id ? 'student' : 'volunteer'
  })

  const isSessionAlive = computed(() => {
    if (!session.value?.createdAt) {
      return false
    }

    return !session.value.endedAt
  })

  const sessionStatus = computed((): SessionStatus => {
    const inSession = isSessionAlive.value
    const isVolunteer = useUserStore().isVolunteer
    const user = useUserStore().user
    const status = {
      text: 'Ready to chat',
      class: '',
    }

    if (isVolunteer) {
      status.text = 'Ready to help'
    }

    if (user?.banType === 'complete') {
      status.class += 'indicator--banned'
      status.text = 'Paused'
    }

    if (inSession) {
      status.class += 'indicator--session'
      status.text = 'Chat in session'
    }

    if (isVolunteer && !user?.isOnboarded) {
      status.class += 'indicator--onboarding'
      status.text = 'Onboarding'
    }

    if (isVolunteer && user?.isOnboarded && !user?.isApproved) {
      status.class += 'indicator--onboarding'
      status.text = 'Pending approval'
    }

    return status
  })

  const isSessionWaitingForVolunteer = computed(() => {
    if (!session.value.createdAt || !!session.value.endedAt) {
      return false
    }

    return !session.value.volunteerJoinedAt
  })

  const isSessionMatched = computed(() => !!session.value?.volunteerJoinedAt)

  const isSessionInProgress = computed(() => {
    if (!session.value.createdAt) {
      return false
    }

    return !!session.value.volunteerJoinedAt && !session.value.endedAt
  })

  const isSessionOver = computed(() => {
    if (!session.value.createdAt) {
      return false
    }

    return !!session.value.endedAt
  })

  const numberOfUnreadChatMessages = computed(
    () => unreadChatMessageIndices.value.length
  )

  function onlineStatusForPartner(flag: boolean) {
    isPartnerOnline.value = flag
  }

  function calculateCooldown(): number {
    const session = latestSession.value
    const hasNoLatestSession = !session
    const isSessionOngoing = !session?.endedAt
    const wasSessionEndedByVolunteer =
      !!session?.volunteerId &&
      !!session?.endedByUserId &&
      session?.volunteerId === session?.endedByUserId
    if (hasNoLatestSession || isSessionOngoing || wasSessionEndedByVolunteer) {
      return 0
    }

    const sessionCreatedAtMs = new Date(session.createdAt).getTime()
    const currentTimeMs = new Date().getTime()
    const timeSinceLastSessionStartedMs = currentTimeMs - sessionCreatedAtMs
    if (timeSinceLastSessionStartedMs >= SESSION_REQUEST_COOLDOWN_MS) return 0

    const diffInMs = SESSION_REQUEST_COOLDOWN_MS - timeSinceLastSessionStartedMs
    return Math.ceil(Math.max(0, diffInMs / 60000))
  }

  function setCooldown(): number {
    const cooldown = calculateCooldown()
    cooldownMinutes.value = cooldown
    return cooldown
  }

  let cooldownInterval: ReturnType<typeof setInterval> | undefined

  function stopCooldownInterval() {
    clearInterval(cooldownInterval)
    cooldownInterval = undefined
  }

  function startCooldownInterval() {
    stopCooldownInterval()
    const initialCooldown = setCooldown()

    if (initialCooldown > 0) {
      cooldownInterval = setInterval(() => {
        if (setCooldown() === 0) stopCooldownInterval()
      }, ONE_MINUTE_IN_MS)
    }
  }

  async function fetchLatestSession() {
    try {
      const result = await SessionService.getLatestSession()
      latestSession.value = result.sessionData
      startCooldownInterval()
    } catch (err) {
      latestSession.value = {} as LatestSession
      LoggerService.noticeError(
        `Could not set latest session in session store: ${errorFromHttpResponse(err)}`
      )
    }
  }

  function setLatestSession(value: LatestSession) {
    latestSession.value = value
  }

  function setJourneySessionData(value: JourneySessionData) {
    journeySessionData.value = value
  }

  function clearJourneySessionData() {
    journeySessionData.value = undefined
  }

  function setZwibbler(value: Zwibbler | null) {
    zwibbler.value = value
  }

  function setSession(
    value: SessionState | Partial<CurrentSessionPublic> = {}
  ) {
    session.value = value as SessionState | Record<string, never>
  }

  function fetchSession() {
    if (fetchingSessionPromise.value) return fetchingSessionPromise.value
    const p = SessionService.getCurrentSession()
      .then((response) => {
        if (!response) throw new Error('Incomplete current session response')
        setSession(response.sessionData)
        if (isSessionAlive.value) {
          useNotificationsStore().clear()
        }
      })
      .catch((err) => {
        setSession({})
        LoggerService.noticeError(err)
      })
      .finally(() => {
        fetchingSessionPromise.value = null
      })
    fetchingSessionPromise.value = p
    return p
  }

  function clearSession() {
    setSession({})
  }

  function updateSession(sessionData: SessionState | CurrentSessionPublic) {
    setSession(sessionData)
    if (isSessionAlive.value) {
      useNotificationsStore().clear()
    }
    if (sessionData.endedAt && useUserStore().isVolunteer) {
      useAmericaCountsVolunteerStore().startCooldown()
    }
  }

  function setSessionVolunteerSharedInfo(
    publicProfileStats: VolunteerPublicProfileInfoShared
  ) {
    if (!('volunteer' in session.value) || !session.value.volunteer) return
    session.value.volunteer = {
      ...session.value.volunteer,
      publicProfileStats,
    }
  }

  function removePendingMessage(
    message: PendingMessage | UserMessage | ChatBotMessage
  ) {
    if ('msgId' in message)
      session.value.pendingMessages =
        session.value.pendingMessages?.filter(
          (m: PendingMessage) => m?.msgId !== message.msgId
        ) ?? []
  }

  function addPendingMessage(message: PendingMessage) {
    if (
      message &&
      !session.value.messages.some(
        (m) => (m as PendingMessage).msgId === message.msgId
      )
    ) {
      if (!session.value.pendingMessages) {
        session.value.pendingMessages = []
      }
      session.value.pendingMessages.push(message)
    }
    // Messages that never echo back from the server would stay pending forever.
    setTimeout(() => {
      removePendingMessage(message)
    }, 7000)
  }

  function addMessage(message: UserMessage | ChatBotMessage) {
    removePendingMessage(message)
    const directMessages = useDirectMessagesStore()
    if (message.sessionId === session.value.id) {
      session.value.messages.push(message)
    } else if (message.sessionId === directMessages.recapSession.id) {
      directMessages.pushRecapMessage(message)
    } else {
      LoggerService.noticeError(
        'Received message for unknown session: ' + message.sessionId
      )
    }
  }

  function markChatMessageAsUnread(index: number) {
    if (typeof index === 'number') {
      unreadChatMessageIndices.value.push(index)
    }
  }

  function markChatMessageAsRead(index: number) {
    if (typeof index === 'number') {
      unreadChatMessageIndices.value = unreadChatMessageIndices.value.filter(
        (v) => v !== index
      )
    }
  }

  function markChatMessagesAsRead(indices: number[]) {
    if (indices && indices.length > 0) {
      unreadChatMessageIndices.value = unreadChatMessageIndices.value.filter(
        (v) => indices.indexOf(v) === -1
      )
    }
  }

  function setChatSessionId(sessionId: string) {
    if (sessionId !== chatSessionId.value) {
      unreadChatMessageIndices.value = []
      chatSessionId.value = sessionId
    }
  }

  function updateHadASession(flag: boolean) {
    hadASession.value = flag
  }

  function updatePrevSessionSubject(subject: string) {
    prevSessionSubject.value = subject
  }

  function setSessionIsEnding(isEnding: boolean) {
    sessionIsEnding.value = isEnding
  }

  function updatePresessionSurvey(surveyData: PresessionSurveySubmission) {
    presessionSurvey.value = surveyData
  }

  function clearPresessionSurvey() {
    presessionSurvey.value = null
  }

  function firstDashboardVisit(value: boolean) {
    isFirstDashboardVisit.value = value
  }

  return {
    isPartnerOnline,
    latestSession,
    cooldownMinutes,
    journeySessionData,
    zwibbler,
    hasCooldown,
    onlineStatusForPartner,
    startCooldownInterval,
    stopCooldownInterval,
    fetchLatestSession,
    setLatestSession,
    setJourneySessionData,
    clearJourneySessionData,
    setZwibbler,
    session,
    isFirstDashboardVisit,
    presessionSurvey,
    unreadChatMessageIndices,
    chatSessionId,
    hadASession,
    prevSessionSubject,
    sessionIsEnding,
    fetchingSessionPromise,
    sessionPath,
    sessionPartner,
    roleInCurrentSession,
    isSessionAlive,
    sessionStatus,
    isSessionWaitingForVolunteer,
    isSessionMatched,
    isSessionInProgress,
    isSessionOver,
    numberOfUnreadChatMessages,
    setSession,
    fetchSession,
    clearSession,
    updateSession,
    setSessionVolunteerSharedInfo,
    addPendingMessage,
    addMessage,
    markChatMessageAsUnread,
    markChatMessageAsRead,
    markChatMessagesAsRead,
    setChatSessionId,
    updateHadASession,
    updatePrevSessionSubject,
    setSessionIsEnding,
    updatePresessionSurvey,
    clearPresessionSurvey,
    firstDashboardVisit,
  }
})
