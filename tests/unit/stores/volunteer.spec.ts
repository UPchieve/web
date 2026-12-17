import { it, vi, describe, expect, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useUserStore } from '@/stores/user'
import * as AutoJoinVolunteerService from '@/services/AutoJoinVolunteerService'
import { useNotificationsStore } from '@/stores/notifications'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useVolunteerStore } from '@/stores/volunteer'
import { useSessionStore, type SessionState } from '@/stores/session'
import { EVENTS, POSTHOG_FEATURE_FLAGS } from '@/consts'
import sendWebNotification from '@/utils/send-web-notification'
import AnalyticsService from '@/services/AnalyticsService'

vi.mock('@/services/AutoJoinVolunteerService', { spy: true })
vi.mock('@/utils/send-web-notification')

beforeEach(() => {
  vi.resetAllMocks()
  setActivePinia(createPinia())
})

function setUser(user: Record<string, unknown>, session = {}) {
  useUserStore().setUser(user)
  useSessionStore().setSession(session as SessionState)
}

// A tick interval is already running, so none is started.
function stubRunningTicker() {
  useVolunteerStore().tickIntervalId = 1 as never
}

describe('handleIncomingSessions', () => {
  const mockVueContext = {
    $router: {
      currentRoute: {
        value: {
          path: '/profile',
        },
      },
    },
  }

  it('Sets allOpenSessions to an empty array when the volunteer is not ready to tutor', async () => {
    setUser({
      userType: 'volunteer',
      banType: 'complete',
      isApproved: true,
      isOnboarded: true,
    })
    const store = useVolunteerStore()
    store.allOpenSessions = ['test-session-1']

    expect(store.isReadyToTutor).toEqual(false)

    await store.handleIncomingSessions({
      context: mockVueContext as never,
      sessions: ['test-session-2'],
    })
    expect(store.allOpenSessions).toEqual([])
  })

  describe('lockedOpenSessions with requests a student made for a specific coach', () => {
    const openSession = {
      id: 'open',
      subTopic: 'usHistory',
      student: { firstname: 'Ada' },
      isExclusive: false,
    }
    const requestForAnotherCoach = {
      ...openSession,
      id: 'for-another-coach',
      isExclusive: true,
      requestedVolunteerId: 'another-coach',
    }
    const requestForThisCoach = {
      ...openSession,
      id: 'for-this-coach',
      isExclusive: true,
      requestedVolunteerId: 'coach',
    }

    async function getOpenSessionIds(user: Record<string, unknown>) {
      useFeatureFlagsStore().toggleFlags[
        POSTHOG_FEATURE_FLAGS.COMBINED_ONBOARDING_CHECKLIST
      ] = true
      setUser({
        id: 'coach',
        userType: 'volunteer',
        isApproved: true,
        subjects: [],
        mutedSubjectAlerts: [],
        ...user,
      })
      const store = useVolunteerStore()
      stubRunningTicker()

      await store.handleIncomingSessions({
        context: mockVueContext as never,
        sessions: [openSession, requestForAnotherCoach, requestForThisCoach],
      })

      const ids = (sessions: { id: string }[]) => sessions.map(({ id }) => id)
      return {
        locked: ids(store.lockedOpenSessions),
        available: ids(store.availableSessions),
        exclusive: ids(store.exclusiveSessions),
      }
    }

    it('hides requests for another coach from a coach who is not ready to tutor', async () => {
      const { locked } = await getOpenSessionIds({ isOnboarded: false })

      expect(locked).toEqual(['open', 'for-this-coach'])
    })

    it('hides requests for another coach from a coach who is ready to tutor', async () => {
      const lists = await getOpenSessionIds({
        isOnboarded: true,
        subjects: ['usHistory'],
      })

      expect(lists).toEqual({
        locked: [],
        available: ['open'],
        exclusive: ['for-this-coach'],
      })
    })
  })

  it('passes available and personally requested sessions to America Counts auto-join', async () => {
    const autoJoin = vi.mocked(
      AutoJoinVolunteerService.maybeAutoJoinOldestSession
    )
    autoJoin.mockResolvedValue(undefined)
    const coach = {
      id: 'coach',
      userType: 'volunteer',
      isApproved: true,
      isOnboarded: true,
      subjects: ['algebraOne'],
      mutedSubjectAlerts: [],
      sponsorships: [{ key: 'america-counts' }],
    }
    setUser(coach)
    const store = useVolunteerStore()
    stubRunningTicker()
    const session = {
      id: 'available',
      subTopic: 'algebraOne',
      student: { currentGradeName: '8th' },
      isExclusive: false,
    }
    const reserved = {
      ...session,
      id: 'reserved',
      isExclusive: true,
      requestedVolunteerId: 'another-coach',
    }
    const requested = {
      ...reserved,
      id: 'requested',
      requestedVolunteerId: 'coach',
    }

    await store.handleIncomingSessions({
      context: mockVueContext as never,
      sessions: [reserved, session, requested],
    })
    expect(autoJoin).toHaveBeenCalledWith([session, requested])
  })

  it('leaves muted subjects out of FWS auto-join', async () => {
    const autoJoin = vi.mocked(
      AutoJoinVolunteerService.maybeAutoJoinOldestSession
    )
    autoJoin.mockResolvedValue(undefined)
    setUser({
      id: 'coach',
      userType: 'volunteer',
      isApproved: true,
      isOnboarded: true,
      subjects: ['physics', 'algebraOne'],
      mutedSubjectAlerts: ['physics'],
      sponsorships: [{ key: 'fws' }],
    })
    stubRunningTicker()
    const unmuted = {
      id: 'unmuted',
      subTopic: 'algebraOne',
      student: { currentGradeName: '11th' },
      isExclusive: false,
    }
    const muted = { ...unmuted, id: 'muted', subTopic: 'physics' }

    await useVolunteerStore().handleIncomingSessions({
      context: mockVueContext as never,
      sessions: [muted, unmuted],
    })

    expect(autoJoin).toHaveBeenCalledWith([unmuted])
  })

  describe('alerting the coach to a new session', () => {
    function buildSession(id: string) {
      return {
        id,
        subTopic: 'algebraOne',
        subjectDisplayName: 'Algebra 1',
        student: { firstname: 'Ada' },
        isExclusive: false,
      }
    }

    function setReadyCoach(session = {}) {
      setUser(
        {
          userType: 'volunteer',
          isApproved: true,
          isOnboarded: true,
          subjects: ['algebraOne'],
          mutedSubjectAlerts: [],
        },
        session
      )
      stubRunningTicker()
    }

    it('alerts when a session the coach can take comes in', async () => {
      setReadyCoach()

      await useVolunteerStore().handleIncomingSessions({
        context: mockVueContext as never,
        sessions: [buildSession('session-1')],
      })

      expect(sendWebNotification).toHaveBeenCalledTimes(1)
    })

    it('does not alert again for a session the coach has already seen', async () => {
      setReadyCoach()
      const store = useVolunteerStore()
      const sessions = [buildSession('session-1')]
      await store.handleIncomingSessions({
        context: mockVueContext as never,
        sessions,
      })

      await store.handleIncomingSessions({
        context: mockVueContext as never,
        sessions,
      })

      expect(sendWebNotification).toHaveBeenCalledTimes(1)
    })

    it('does not alert for a session in a subject the coach cannot take', async () => {
      setReadyCoach()

      await useVolunteerStore().handleIncomingSessions({
        context: mockVueContext as never,
        sessions: [{ ...buildSession('session-1'), subTopic: 'calculusAB' }],
      })

      expect(sendWebNotification).not.toHaveBeenCalled()
    })

    it('does not alert while the coach is in a session', async () => {
      setReadyCoach({
        createdAt: new Date().toISOString(),
      })

      await useVolunteerStore().handleIncomingSessions({
        context: mockVueContext as never,
        sessions: [buildSession('session-1')],
      })

      expect(sendWebNotification).not.toHaveBeenCalled()
    })
  })
})

describe('isReadyToTutor', () => {
  const readyCoach = {
    userType: 'volunteer',
    isOnboarded: true,
    isApproved: true,
    banType: null,
  }

  it('Positive case: Returns true when the volunteer is ready to tutor', () => {
    setUser(readyCoach)
    expect(useVolunteerStore().isReadyToTutor).toEqual(true)
  })

  it.each([
    { userType: 'student' },
    { isApproved: false },
    { isOnboarded: false },
    { banType: 'complete' },
    { banType: 'shadow' },
  ])('Negative cases: Returns FALSE when %o', (override) => {
    setUser({ ...readyCoach, ...override })

    expect(useVolunteerStore().isReadyToTutor).toEqual(false)
  })

  it('Is true even if the coach is live media-banned', () => {
    setUser({ ...readyCoach, banType: 'live_media' })

    expect(useVolunteerStore().isReadyToTutor).toEqual(true)
  })
})

describe('isOnboardedAndApproved', () => {
  it.each([{ banType: 'complete' }, { banType: 'shadow' }, { banType: null }])(
    'ignores bans, banType $banType',
    ({ banType }) => {
      setUser({
        userType: 'volunteer',
        isOnboarded: true,
        isApproved: true,
        banType,
      })
      expect(useVolunteerStore().isOnboardedAndApproved).toEqual(true)
    }
  )
})

describe('gotoSession', () => {
  it('clears the session when the alert has no type, subtopic or id', () => {
    setUser({ userType: 'volunteer' }, { id: 'stale-session' })
    const push = vi.fn()

    useVolunteerStore().gotoSession({
      context: { $router: { push } } as never,
      session: { id: 'session-1' },
    })

    expect(push).not.toHaveBeenCalled()
    expect(useSessionStore().session).toEqual({})
  })
})

describe('alertVolunteer', () => {
  function buildSession(id: string) {
    return {
      id,
      subTopic: 'algebraOne',
      subjectDisplayName: 'Algebra 1',
      student: { firstname: 'Ada' },
      isExclusive: false,
    }
  }

  function seedReadyCoach(sessions: ReturnType<typeof buildSession>[]) {
    setUser({
      userType: 'volunteer',
      isApproved: true,
      isOnboarded: true,
      subjects: ['algebraOne'],
    })
    const store = useVolunteerStore()
    store.allOpenSessions = sessions
    return store
  }

  it('keeps the session offer and check-in when replacing session alerts with the rollup', async () => {
    const sessions = [1, 2, 3, 4, 5].map((n) => buildSession(`session-${n}`))
    const store = seedReadyCoach(sessions)
    const notificationsStore = useNotificationsStore()
    notificationsStore.add({
      id: 'offer',
      title: 'Offer',
      type: 'session-offer',
    })
    notificationsStore.add({
      id: 'queue-check-in',
      title: 'Still there?',
      type: 'queue-check-in',
    })
    notificationsStore.add({
      id: 'session-1',
      title: 'Algebra 1',
      type: 'secondary',
    })

    store.alertVolunteer({
      context: {
        $router: { currentRoute: { value: { path: '/profile' } } },
      } as never,
      session: sessions[4],
    })

    expect(notificationsStore.notifications.map(({ id }) => id)).toEqual([
      'offer',
      'queue-check-in',
      'rollup-alert',
    ])
  })

  it('passes on the rollup without waiting for analytics', () => {
    vi.spyOn(AnalyticsService, 'captureEvent').mockReturnValue(
      new Promise(() => {})
    )
    const sessions = [1, 2, 3, 4, 5].map((n) => buildSession(`session-${n}`))
    const store = seedReadyCoach(sessions)

    store.alertVolunteer({
      context: {
        $router: { currentRoute: { value: { path: '/profile' } } },
      } as never,
      session: sessions[4],
    })
    const [rollup] = useNotificationsStore().notifications

    expect(rollup.secondaryCta!.action!()).toBeUndefined()
  })

  function alertOn(path: string) {
    const session = buildSession('session-1')
    const store = seedReadyCoach([session])

    store.alertVolunteer({
      context: { $router: { currentRoute: { value: { path } } } } as never,
      session,
    })

    return useNotificationsStore().notifications
  }

  it.each([
    ['/session/math/algebra-one/1', 0],
    ['/feedback/1', 1],
    ['/sessions/history', 1],
  ])('on %s, adds %i session alert(s)', (path, count) => {
    expect(alertOn(path)).toHaveLength(count)
  })

  it('auto-dismisses a session alert after 15 seconds', () => {
    const [alert] = alertOn('/dashboard')

    expect(alert.duration).toBe(15000)
  })

  it('counts joining and passing from a session alert', async () => {
    vi.spyOn(AnalyticsService, 'captureEvent').mockImplementation(() => {})
    const [alert] = alertOn('/dashboard')

    await alert.cta!.action()

    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
      EVENTS.VOLUNTEER_JOINED_SESSION_FROM_NOTIFICATION
    )
    expect(AnalyticsService.captureEvent).not.toHaveBeenCalledWith(
      EVENTS.VOLUNTEER_DISMISSED_NOTIFICATION
    )

    await alert.secondaryCta!.action!()

    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
      EVENTS.VOLUNTEER_DISMISSED_NOTIFICATION
    )
  })

  it('passes on a session alert without waiting for analytics', () => {
    vi.spyOn(AnalyticsService, 'captureEvent').mockReturnValue(
      new Promise(() => {})
    )
    const [alert] = alertOn('/dashboard')

    expect(alert.secondaryCta!.action!()).toBeUndefined()
  })
})
