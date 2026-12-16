import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import SessionService from '@/services/SessionService'
import { socket } from '@/socket'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'
import type { CheckIn, CheckInReason, SessionOffer } from '@/types/sessions'
import sendWebNotification from '@/utils/send-web-notification'
import { showToast } from '@/utils/toast'
import {
  useNotificationsStore,
  type Notification as AttentionNotification,
} from '@/stores/notifications'
import { useVolunteerStore } from '@/stores/volunteer'
import { useSessionStore } from '@/stores/session'
import { useUserStore } from '@/stores/user'
import StudentIcon from '@/assets/user_avatars/student-icon.svg?component'
import PencilIcon from '@/assets/pencil.svg?component'
import NetworkService, { isNetworkError } from '@/services/NetworkService'
import { getClientUUID } from '@/services/PresenceService'
import LoggerService from '@/services/LoggerService'

export type QueueJoiningState =
  | 'joining'
  | 'joined'
  | 'leaving'
  | 'not in queue'
  | 'join failed'
  | 'leave failed'
// why subway removed the coach from the queue (sent with the `queue:left` socket event)
export type LeaveQueueReason =
  | 'manually exited queue'
  | 'inactive'
  | 'joined session'
  | 'switched role'
  | 'missed check-in'

const CHECK_IN_NOTIFICATION_ID = 'queue-check-in'
const CHECK_IN_DESCRIPTIONS: Record<CheckInReason, string> = {
  'missed offer':
    "A session offer ran out before you chose Join or Pass. If you can't take it, remember to click Pass so our students get matched as quickly as possible.",
  idle: "You've been away for a while. Let us know you're still here so we can keep sending you students.",
}

const IN_QUEUE_STATES = new Set<QueueJoiningState>([
  'joining',
  'joined',
  'leave failed',
])
export type QueueState = QueueJoiningState | 'disabled'

export const useSessionOfferStore = defineStore('sessionOffer', () => {
  const offer = shallowRef<SessionOffer | null>(null)

  const queueJoiningState = ref<QueueJoiningState>('not in queue')
  const isInQueue = computed(() => IN_QUEUE_STATES.has(queueJoiningState.value))
  // when the coach joined the queue; set only while they're in it
  const inQueueSince = ref<Date | null>(null)
  // why subway last took the coach out of the queue; the dashboard shows a
  // toast while it's set, and clears it when the toast closes
  const leftQueueReason = ref<LeaveQueueReason | null>(null)

  const isQueuePending = computed((): boolean => {
    return (
      queueJoiningState.value === 'joining' ||
      queueJoiningState.value === 'leaving'
    )
  })

  const isJoinQueueDisabled = computed((): boolean => {
    return isQueuePending.value || useSessionStore().isSessionAlive
  })

  const queueState = computed((): QueueState => {
    return useSessionStore().isSessionAlive
      ? 'disabled'
      : queueJoiningState.value
  })

  // sets both together, so inQueueSince can't drift from the joining state
  function setQueueStatus(joiningState: QueueJoiningState, since: Date | null) {
    queueJoiningState.value = joiningState
    inQueueSince.value = since
  }

  const isEligibleToJoinQueue = computed((): boolean => {
    return (
      useUserStore().isVolunteer &&
      useVolunteerStore().isReadyToTutor &&
      !useSessionStore().isSessionAlive &&
      useFeatureFlagsStore().isSessionOffersEnabledForCoach
    )
  })

  /**
   * Fetches the coach's queue state from subway. Called on app load, and again
   * when the socket reconnects, since a `queue:left` event sent while we were
   * disconnected never reaches us.
   */
  async function loadQueueStatus() {
    try {
      const {
        isInQueue,
        inQueueSince: since,
        checkIn,
      } = await NetworkService.getVolunteerQueueStatus()
      setQueueStatus(
        isInQueue ? 'joined' : 'not in queue',
        since ? new Date(since) : null
      )
      if (!checkIn) {
        clearCheckIn()
        return
      }
      showCheckIn(checkIn)
    } catch (error) {
      // keep whatever state we had; the next load will try again
      LoggerService.noticeError(error)
    }
  }

  async function joinQueue() {
    setQueueStatus('joining', null)
    try {
      const { joinedAt } =
        await NetworkService.joinVolunteerQueue(getClientUUID())
      const since = joinedAt ? new Date(joinedAt) : null
      if (!since) {
        throw new Error('Invalid queue join time')
      }
      setQueueStatus('joined', since)
    } catch (error) {
      LoggerService.noticeError(error)
      AnalyticsService.captureEvent(EVENTS.OFFERS_JOIN_QUEUE_FAILED)
      setQueueStatus('join failed', null)
      const clientMessage = isNetworkError(error) && error.clientMessage
      await showToast(
        clientMessage ||
          "We couldn't add you to the queue. Please refresh and try again.",
        true
      )
    }
  }

  async function leaveQueue(): Promise<boolean> {
    // still in the queue until the leave succeeds, so keep inQueueSince
    setQueueStatus('leaving', inQueueSince.value)
    try {
      await NetworkService.leaveVolunteerQueue()
      setQueueStatus('not in queue', null)
      return true
    } catch (error) {
      LoggerService.noticeError(error)
      AnalyticsService.captureEvent(EVENTS.OFFERS_LEAVE_QUEUE_FAILED)
      setQueueStatus('leave failed', inQueueSince.value)
      return false
    }
  }

  /**
   * Coaches automatically rejoin the queue after a session ends.
   * This is triggered from subway over the sockets.
   */
  function onJoinedQueue(joinedAt: Date) {
    setQueueStatus('joined', joinedAt)
  }

  function onLeftQueue(reason: LeaveQueueReason) {
    clearCheckIn()
    setQueueStatus('not in queue', null)
    leftQueueReason.value = reason
  }

  function showCheckIn({ reason, expiresAt }: CheckIn) {
    /** prevent showing check in when racing against joining a session */
    if (useSessionStore().isSessionAlive) return
    const isShowing = useNotificationsStore().notifications.some(
      ({ id }) => id === CHECK_IN_NOTIFICATION_ID
    )
    if (isShowing) return

    const captureEvent = (event: string) =>
      AnalyticsService.captureEvent(event, { reason })

    raiseAlert(
      {
        id: CHECK_IN_NOTIFICATION_ID,
        type: CHECK_IN_NOTIFICATION_ID,
        icon: PencilIcon,
        label: 'Still there?',
        title: 'Psst... still with us?',
        description: CHECK_IN_DESCRIPTIONS[reason],
        cta: {
          text: "I'm here!",
          action: async () => {
            const { checkedIn } = await NetworkService.checkInToVolunteerQueue()
            clearCheckIn()
            if (!checkedIn) {
              captureEvent(EVENTS.OFFERS_CHECK_IN_REJECTED)
              await loadQueueStatus()
              return
            }
            captureEvent(EVENTS.OFFERS_CHECKED_IN)
          },
        },
        secondaryCta: {
          text: 'Leave queue',
          action: async () => {
            if (!(await leaveQueue()))
              throw new Error('Failed to leave the queue from the check-in')
            captureEvent(EVENTS.OFFERS_LEFT_QUEUE_FROM_CHECK_IN)
            clearCheckIn()
          },
        },
        duration: new Date(expiresAt).getTime() - Date.now(),
        countdown: true,
        onExpire: () => {
          captureEvent(EVENTS.OFFERS_CHECK_IN_TIMED_OUT)
          clearCheckIn()
        },
        modal: true,
      },
      !offer.value,
      'Are you still there?',
      {
        body: 'Open UPchieve to stay in the queue or leave it.',
        tag: CHECK_IN_NOTIFICATION_ID,
        requireInteraction: true,
      },
      { type: CHECK_IN_NOTIFICATION_ID, reason }
    )
    captureEvent(EVENTS.OFFERS_SAW_CHECK_IN)
  }

  function clearCheckIn() {
    useNotificationsStore().remove(CHECK_IN_NOTIFICATION_ID)
  }

  function clearLeftQueueReason() {
    leftQueueReason.value = null
  }

  function show(newOffer: SessionOffer) {
    if (useSessionStore().isSessionAlive) return
    if (offer.value) clear(offer.value.sessionId)
    offer.value = newOffer

    const { sessionId, subject, topic, subjectDisplayName } = newOffer
    const studentFirstName = newOffer.studentFirstName ?? 'Student'
    const totalSeconds = Math.floor(
      (new Date(newOffer.expiresAt).getTime() - Date.now()) / 1000
    )
    const captureEvent = (event: string) =>
      AnalyticsService.captureEvent(event, {
        sessionId,
        countOfAvailableSessionsInList:
          useVolunteerStore().availableSessions.length,
        countOfExclusiveSessionsInList:
          useVolunteerStore().exclusiveSessions.length,
      })

    raiseAlert(
      {
        id: notificationId(sessionId),
        type: 'session-offer',
        icon: StudentIcon,
        label: 'Your next match',
        title: subjectDisplayName,
        description: [studentFirstName, newOffer.studentGradeLevel]
          .filter(Boolean)
          .join(' · '),
        cta: {
          text: 'Join',
          action: () => {
            AnalyticsService.captureEvent(
              EVENTS.VOLUNTEER_JOINED_SESSION_FROM_NOTIFICATION
            )
            captureEvent(EVENTS.OFFERS_ACCEPTED_SESSION)
            clear(sessionId)
            SessionService.goToSession({
              id: sessionId,
              subTopic: subject,
              type: topic,
            })
          },
        },
        secondaryCta: {
          text: 'Pass',
          action: () => {
            AnalyticsService.captureEvent(
              EVENTS.VOLUNTEER_DISMISSED_NOTIFICATION
            )
            captureEvent(EVENTS.OFFERS_DECLINED_OFFER)
            socket.emit('session-offer:decline', { sessionId })
            clear(sessionId)
          },
        },
        duration: totalSeconds * 1000,
        countdown: true,
        onExpire: () => {
          captureEvent(EVENTS.OFFERS_OFFER_TIMED_OUT)
          clear(sessionId)
        },
        onRemove: () => {
          offer.value = null
        },
        modal: true,
        dismissOnBackdropClick: true,
      },
      true,
      `${studentFirstName} has requested ${article(subjectDisplayName)} ${subjectDisplayName} tutor`,
      {
        body: `We're holding this session for you. Accept in the next ${totalSeconds} seconds.`,
        tag: 'session-offer',
      },
      { type: 'session-offer', sessionId }
    )
    captureEvent(EVENTS.OFFERS_SAW_SESSION_OFFER_ALERT)
  }

  function clear(sessionId: string) {
    useNotificationsStore().remove(notificationId(sessionId))
  }

  return {
    offer,
    show,
    clear,
    queueJoiningState,
    isInQueue,
    inQueueSince,
    leftQueueReason,
    loadQueueStatus,
    joinQueue,
    leaveQueue,
    onLeftQueue,
    onJoinedQueue,
    clearLeftQueueReason,
    showCheckIn,
    clearCheckIn,
    isEligibleToJoinQueue,
    queueState,
    isJoinQueueDisabled,
    isQueuePending,
  }
})

function raiseAlert(
  notification: AttentionNotification,
  toFront: boolean,
  ...webNotificationArgs: Parameters<typeof sendWebNotification>
) {
  const webNotification = sendWebNotification(...webNotificationArgs)
  useNotificationsStore().add(
    {
      ...notification,
      onRemove: () => {
        webNotification?.close()
        notification.onRemove?.()
      },
    },
    toFront
  )
  useVolunteerStore().playAudio({ alertType: 'session offer' })
}

function notificationId(sessionId: string) {
  return `session-offer-${sessionId}`
}

function article(word: string) {
  const firstLetter = Array.from(word)[0]?.toLowerCase()
  return ['a', 'e', 'i', 'o', 'u'].includes(firstLetter) ? 'an' : 'a'
}
