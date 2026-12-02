import { it, vi, describe, expect, beforeEach, afterEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import vuexStore from '@/store'
import * as AmericaCountsVolunteerService from '@/services/AmericaCountsVolunteerService'
import { useNotificationsStore } from '@/stores/notifications'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useVolunteerStore } from '@/stores/volunteer'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'
import sendWebNotification from '@/utils/send-web-notification'

vi.mock('@/services/AmericaCountsVolunteerService', { spy: true })
vi.mock('@/utils/send-web-notification')

beforeEach(() => {
  vi.resetAllMocks()
  setActivePinia(createPinia())
})

afterEach(() => {
  vuexStore.commit('user/setUser', {})
  vuexStore.commit('user/setSession', {})
})

// The store reads the app's global Vuex user module.
function setUser(user: Record<string, unknown>, session = {}) {
  vuexStore.commit('user/setUser', user)
  vuexStore.commit('user/setSession', session)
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
      AmericaCountsVolunteerService.maybeAutoJoinOldestSession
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
        endedAt: null,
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
    expect(vuexStore.state.user.session).toEqual({})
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

  it('keeps a session offer when replacing session alerts with the rollup', async () => {
    const sessions = [1, 2, 3, 4, 5].map((n) => buildSession(`session-${n}`))
    const store = seedReadyCoach(sessions)
    const notificationsStore = useNotificationsStore()
    notificationsStore.add({
      id: 'offer',
      title: 'Offer',
      type: 'session-offer',
    })
    notificationsStore.add({ id: 'session-1', title: 'Algebra 1' })

    store.alertVolunteer({
      context: {
        $router: { currentRoute: { value: { path: '/profile' } } },
      } as never,
      session: sessions[4],
    })

    expect(notificationsStore.notifications.map(({ id }) => id)).toEqual([
      'offer',
      'rollup-alert',
    ])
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
})
