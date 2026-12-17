import { computed, ref, shallowRef, watch } from 'vue'
import { defineStore } from 'pinia'
import type { Router } from 'vue-router'
import Case from 'case'
import { useUserStore } from '@/stores/user'
import sendWebNotification from '@/utils/send-web-notification'
import StudentIcon from '@/assets/user_avatars/student-icon.svg?component'
import * as AutoJoinVolunteerService from '@/services/AutoJoinVolunteerService'
import NetworkService from '@/services/NetworkService'
import * as BrowserStorageService from '@/services/BrowserStorageService'
import LoggerService from '@/services/LoggerService'
import { secondsInMs } from '@/utils/time-utils'
import type { Session } from '@/services/SessionService'
import { useNotificationsStore } from '@/stores/notifications'
import { useAppStore } from '@/stores/app'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useAutoJoinVolunteerStore } from '@/stores/auto-join-volunteer'
import { useSessionStore } from '@/stores/session'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'

type RouterContext = { $router: Router }
type VolunteerFacingStats = Awaited<
  ReturnType<typeof NetworkService.getVolunteerFacingStats>
>

const STATS_POLL_INTERVAL_MS = secondsInMs(10)
type AlertType = 'new session' | 'session offer'

export const useVolunteerStore = defineStore('volunteer', () => {
  const newWaitingStudentAudioElement = shallowRef<HTMLAudioElement | null>(
    null
  )
  const sessionOfferAudioElement = shallowRef<HTMLAudioElement | null>(null)
  const allOpenSessions = ref<Session[]>([])
  const tickIntervalId = ref<ReturnType<typeof setInterval> | null>(null)
  const ticks = ref(0)
  const stats = ref<VolunteerFacingStats | null>(null)
  const statsPollIntervalId = ref<ReturnType<typeof setInterval> | null>(null)

  const showLockedSessions = ref<boolean>(false)
  watch(
    () => useUserStore().user.id,
    (userId) => {
      showLockedSessions.value = userId
        ? BrowserStorageService.getShowLockedSessions(userId)
        : false
    },
    { immediate: true }
  )

  function setShowLockedSessions(show: boolean) {
    showLockedSessions.value = show
    const userId = useUserStore().user.id
    if (userId) BrowserStorageService.setShowLockedSessions(userId, show)
  }

  function setNewWaitingStudentAudioElement(element: HTMLAudioElement | null) {
    newWaitingStudentAudioElement.value = element
  }

  function setSessionOfferAudioElement(element: HTMLAudioElement | null) {
    sessionOfferAudioElement.value = element
  }

  const isOnboardedAndApproved = computed(() => {
    const user = useUserStore().user
    return useUserStore().isVolunteer && user.isOnboarded && user.isApproved
  })

  const isReadyToTutor = computed(() => {
    const user = useUserStore().user
    return (
      isOnboardedAndApproved.value &&
      user.banType !== 'complete' &&
      user.banType !== 'shadow'
    )
  })

  const availableSessions = computed((): Session[] => {
    if (isReadyToTutor.value) {
      const unlockedSubjects = useUserStore().user.subjects ?? []
      return allOpenSessions.value.filter(
        (session) =>
          unlockedSubjects.includes(session.subTopic) && !session.isExclusive
      )
    } else {
      return []
    }
  })

  const lockedOpenSessions = computed((): Session[] => {
    if (isReadyToTutor.value) {
      const unlockedSubjects = useUserStore().user.subjects ?? []
      return allOpenSessions.value.filter(
        (session) =>
          !unlockedSubjects.includes(session.subTopic) && !session.isExclusive
      )
    } else {
      const userId = useUserStore().user.id
      return allOpenSessions.value.filter(
        (session) =>
          !session.isExclusive || session.requestedVolunteerId === userId
      )
    }
  })

  const exclusiveSessions = computed((): Session[] => {
    if (isReadyToTutor.value) {
      const unlockedSubjects = useUserStore().user.subjects ?? []
      const userId = useUserStore().user.id
      return allOpenSessions.value.filter(
        (session) =>
          unlockedSubjects.includes(session.subTopic) &&
          session.isExclusive &&
          session.requestedVolunteerId === userId
      )
    } else {
      return []
    }
  })

  const autoJoinableSessions = computed((): Session[] => [
    ...availableSessions.value,
    ...exclusiveSessions.value,
  ])

  async function fetchStats() {
    try {
      stats.value = await NetworkService.getVolunteerFacingStats()
    } catch (error) {
      LoggerService.noticeError(error)
    }
  }

  function startPollingStats() {
    if (statsPollIntervalId.value) return
    fetchStats()
    statsPollIntervalId.value = setInterval(fetchStats, STATS_POLL_INTERVAL_MS)
  }

  function stopPollingStats() {
    clearInterval(statsPollIntervalId.value ?? undefined)
    statsPollIntervalId.value = null
    stats.value = null
  }

  function gotoSession({
    context,
    session,
  }: {
    context: RouterContext
    session: Session
  }) {
    const { type, subTopic, id } = session
    const path = `/session/${Case.kebab(type)}/${Case.kebab(subTopic)}/${id}`
    if (type && subTopic && id) {
      context.$router.push(path)
    } else {
      useSessionStore().clearSession()
    }
  }

  function playAudio({ alertType }: { alertType: AlertType }) {
    const audio =
      alertType === 'session offer'
        ? sessionOfferAudioElement.value
        : newWaitingStudentAudioElement.value
    try {
      audio?.play()
    } catch (error) {
      // eslint-disable-next-line no-console
      console.log('Unable to play audio', { error, alertType })
    }
  }

  function alertVolunteer({
    context,
    session,
  }: {
    context: RouterContext
    session: Session
  }) {
    const sessionsToJoin = availableSessions.value
    const isAvailableSession = sessionsToJoin.some((s) => s?.id === session.id)
    if (!isAvailableSession) {
      return
    }

    playAudio({ alertType: 'new session' })
    sendWebNotification(
      `${session.student?.firstname ?? 'A student'} needs help`,
      {
        body: `Can you help them with ${session.subjectDisplayName}?`,
      }
    )
    if (context.$router.currentRoute.value.path.startsWith('/session/')) return
    const isMobile = useAppStore().mobileMode
    const isDashboard = context.$router.currentRoute.value.path === '/dashboard'
    if (isDashboard && isMobile) {
      return
    }
    const notificationsStore = useNotificationsStore()
    const notifications = notificationsStore.notifications
    const rollupShowing =
      notifications.findIndex(({ id }) => id === 'rollup-alert') > -1
    if (
      (!isMobile && sessionsToJoin.length > 4) ||
      (isMobile && sessionsToJoin.length > 3)
    ) {
      if (rollupShowing) {
        notificationsStore.updateTitle({
          notificationId: 'rollup-alert',
          title: `There are ${sessionsToJoin.length} students that need help`,
        })
      } else {
        notifications
          .filter(({ type }) => type === 'secondary')
          .forEach(({ id }) => notificationsStore.remove(id))
        notificationsStore.add({
          id: 'rollup-alert',
          icon: StudentIcon,
          title: `There are ${sessionsToJoin.length} students that need help`,
          cta: {
            text: 'Go to dashboard',
            action: async () => {
              AnalyticsService.captureEvent(
                EVENTS.VOLUNTEER_JOINED_SESSION_FROM_NOTIFICATION
              )
              await context.$router.push('/')
            },
          },
          secondaryCta: {
            text: 'Pass',
            action: () => {
              AnalyticsService.captureEvent(
                EVENTS.VOLUNTEER_DISMISSED_NOTIFICATION
              )
            },
          },
          type: 'secondary',
          duration: 1000 * 15,
        })
      }
    } else {
      notificationsStore.add({
        id: session.id,
        icon: StudentIcon,
        title: session.subjectDisplayName,
        description: [
          session.student?.firstname,
          session.student?.currentGradeName,
          !session.isExclusive && 'Any coach can join',
        ]
          .filter(Boolean)
          .join(' · '),
        cta: {
          text: 'Join',
          action: () => {
            AnalyticsService.captureEvent(
              EVENTS.VOLUNTEER_JOINED_SESSION_FROM_NOTIFICATION
            )
            gotoSession({ context, session })
          },
        },
        secondaryCta: {
          text: 'Pass',
          action: () => {
            AnalyticsService.captureEvent(
              EVENTS.VOLUNTEER_DISMISSED_NOTIFICATION
            )
          },
        },
        type: 'secondary',
        duration: 1000 * 15,
      })
      notificationsStore.remove('rollup-alert')
    }
  }

  /*
   * Update the `tick` state at a specified interval.
   * This can be used for things like:
   *  - rendering a dynamic wait time for specific students
   *  - dispatching an audio or visual alert at specified times
   */
  function tickInterval(wait = 1000) {
    tickIntervalId.value = setInterval(() => {
      if (allOpenSessions.value.length === 0) {
        clearInterval(tickIntervalId.value ?? undefined)
        tickIntervalId.value = null
        ticks.value = 0
      } else {
        ticks.value = ticks.value + 1
      }
    }, wait)
  }

  function setSessionToExpire(sessionId: string) {
    const ONE_MINUTE_IN_MS = 1000 * 60
    setTimeout(() => {
      allOpenSessions.value = allOpenSessions.value.filter(
        (s) => s.id !== sessionId
      )
    }, ONE_MINUTE_IN_MS)
  }

  async function handleIncomingSessions({
    context,
    sessions,
  }: {
    context: RouterContext
    sessions: Session[]
  }) {
    const user = useUserStore().user as Record<string, any> & {
      subjects: string[]
    }

    /*
     * EXPERIMENT: we have a new combined onboarding checklist that shows all available sessions
     * as "locked" sessions.
     */
    const isNotReadyAndIsNotInExperiment =
      !isReadyToTutor.value &&
      !useFeatureFlagsStore().isCombinedOnboardingChecklistEnabled

    const cantJoinSessions =
      !sessions || !Array.isArray(sessions) || isNotReadyAndIsNotInExperiment
    if (cantJoinSessions) {
      allOpenSessions.value = []
      return
    }

    // Trigger tick dispatch at interval if there is no timer running
    if (sessions.length > 0 && !tickIntervalId.value) {
      tickInterval(1000)
    }

    const eligibleSessions: Session[] = []
    const socketSessions = sessions.filter((session) => !session.volunteer)
    for (const session of socketSessions) {
      const { subTopic } = session

      const isAdminOrTestUser = user.isAdmin || user.isTestUser
      // Show test accounts to admin and test volunteer accounts
      if (
        (session.student.isTestUser && !isAdminOrTestUser) ||
        (session.student.isShadowBanned && !user.isAdmin)
      ) {
        continue
      }

      const { autoJoinGroupKey, isAutoJoinVolunteer } =
        useAutoJoinVolunteerStore()
      if (isAutoJoinVolunteer) {
        if (
          AutoJoinVolunteerService.isEligibleSession({
            volunteer: user,
            session,
            groupKey: autoJoinGroupKey,
          })
        ) {
          eligibleSessions.push(session)
        }
        /*
         * when we're in this if block, we always want to continue
         * as auto-join volunteers (America Counts, FWS) should only ever get
         * the sessions their group allows
         */
        continue
      }

      const isMuted = user.mutedSubjectAlerts.includes(subTopic)

      if (!isMuted) {
        eligibleSessions.push(session)
      }
    }

    const prevOpenSessions = allOpenSessions.value
    /*
     * Remove any existing notifications of sessions that were picked up or canceled.
     * If showing locked sessions is enabled, set a 1-minute timeout before removing
     * this session from the list.
     */
    const removedSessions = prevOpenSessions.filter(
      (session) => !eligibleSessions.some((s) => s.id === session.id)
    )
    for (const removedSession of removedSessions) {
      // If a locked session was cancelled or picked up, let it remain in the list for
      // a short time to give the coach a chance to still click on it to take the cert quiz.
      useNotificationsStore().remove(removedSession.id)
      const isLockedSession = !user.subjects.includes(removedSession.subTopic)
      if (isLockedSession) {
        setSessionToExpire(removedSession.id)
        eligibleSessions.push(removedSession) // Add session back to the list for now
      }
    }

    allOpenSessions.value = eligibleSessions

    // We will send volunteers a notification if new session(s) have come in and they are
    // available.
    const oldSessionIds = prevOpenSessions.map((s) => s.id)
    const alertableSessions = availableSessions.value.filter(
      (s) => !oldSessionIds.includes(s.id)
    )

    // Only alert for sessions the volunteer is qualified to join
    const newSession = alertableSessions.length
      ? alertableSessions[alertableSessions.length - 1]
      : null

    const volunteerIsNotInSession = !useSessionStore().isSessionAlive
    if (volunteerIsNotInSession && newSession) {
      alertVolunteer({ context, session: newSession })
    }

    if (
      useAutoJoinVolunteerStore().isAutoJoinVolunteer &&
      !useSessionStore().session?.id
    ) {
      AutoJoinVolunteerService.maybeAutoJoinOldestSession(
        autoJoinableSessions.value
      )
    }
  }

  return {
    newWaitingStudentAudioElement,
    sessionOfferAudioElement,
    allOpenSessions,
    tickIntervalId,
    ticks,
    stats,
    statsPollIntervalId,
    isOnboardedAndApproved,
    isReadyToTutor,
    availableSessions,
    lockedOpenSessions,
    exclusiveSessions,
    showLockedSessions,
    setShowLockedSessions,
    autoJoinableSessions,
    setNewWaitingStudentAudioElement,
    setSessionOfferAudioElement,
    fetchStats,
    startPollingStats,
    stopPollingStats,
    gotoSession,
    playAudio,
    alertVolunteer,
    tickInterval,
    setSessionToExpire,
    handleIncomingSessions,
  }
})
