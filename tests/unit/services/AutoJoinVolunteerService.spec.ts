import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import router from '@/router'
import AnalyticsService from '@/services/AnalyticsService'
import {
  getAutoJoinGroupKey,
  isEligibleSession,
  maybeAutoJoinOldestSession,
} from '@/services/AutoJoinVolunteerService'
import { EVENTS } from '@/consts'
import { useAutoJoinVolunteerStore } from '@/stores/auto-join-volunteer'
import { useVolunteerStore } from '@/stores/volunteer'
import { useUserStore } from '@/stores/user'

vi.mock('@/router', async () => {
  const { createMemoryHistory, createRouter } = await import('vue-router')
  const component = { render: () => null }

  return {
    default: createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/dashboard', component },
        { path: '/training', component },
        { path: '/session/:subject/:topic/:id', component },
      ],
    }),
  }
})

vi.mock('@/services/NetworkService', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/services/NetworkService')>()

  return {
    ...actual,
    default: {
      ...actual.default,
      currentSession: vi.fn(async () => ({})),
      latestSession: vi.fn(async () => ({ data: {} })),
    },
  }
})

const NOW = new Date('2026-01-01T12:00:00.000Z')
const ONE_MINUTE = 1000 * 60

function makeSession({
  id,
  minutesAgo,
  subTopic = 'algebraOne',
  currentGradeName = '8th',
}: {
  id: string
  minutesAgo: number
  subTopic?: string
  currentGradeName?: string
}) {
  return {
    id,
    type: 'math',
    subTopic,
    createdAt: new Date(NOW.getTime() - minutesAgo * ONE_MINUTE).toISOString(),
    student: { currentGradeName },
  }
}

async function checkForAutoJoin() {
  await maybeAutoJoinOldestSession(useVolunteerStore().availableSessions)
  await flushPromises()
}

beforeEach(async () => {
  vi.clearAllMocks()
  vi.useFakeTimers()
  vi.setSystemTime(NOW)

  useUserStore().setUser({
    id: 'volunteer-1',
    userType: 'volunteer',
    isOnboarded: true,
    isApproved: true,
    banType: null,
    subjects: ['algebraOne'],
    sponsorships: [{ key: 'america-counts' }],
  })

  vi.spyOn(AnalyticsService, 'captureEvent').mockImplementation(() => {})

  await router.replace('/dashboard')
  vi.spyOn(router, 'push')
})

afterEach(async () => {
  // Clear the service's module-level recheck before restoring real timers.
  await maybeAutoJoinOldestSession([])
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('maybeAutoJoinOldestSession', () => {
  it('does not join a session that has waited less than the minimum wait time', async () => {
    useVolunteerStore().allOpenSessions = [
      makeSession({ id: 's1', minutesAgo: 2 }),
    ]

    await checkForAutoJoin()

    expect(router.currentRoute.value.path).toBe('/dashboard')
    expect(router.push).not.toHaveBeenCalled()
    expect(AnalyticsService.captureEvent).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(1)
  })

  it('joins the session when it reaches the minimum wait time', async () => {
    useVolunteerStore().allOpenSessions = [
      makeSession({ id: 's1', minutesAgo: 2 }),
    ]

    await checkForAutoJoin()
    await vi.advanceTimersByTimeAsync(ONE_MINUTE - 1)
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/dashboard')
    expect(router.push).not.toHaveBeenCalled()
    expect(AnalyticsService.captureEvent).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/session/math/algebra-one/s1')
    expect(router.push).toHaveBeenCalledTimes(1)
    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
      EVENTS.AUTO_JOINED_SESSION
    )
    expect(vi.getTimerCount()).toBe(0)
  })

  it('joins immediately when a session has already waited long enough', async () => {
    useVolunteerStore().allOpenSessions = [
      makeSession({ id: 's1', minutesAgo: 5 }),
    ]

    await checkForAutoJoin()

    expect(router.currentRoute.value.path).toBe('/session/math/algebra-one/s1')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('joins the oldest session that has waited long enough', async () => {
    useVolunteerStore().allOpenSessions = [
      makeSession({ id: 'too-new', minutesAgo: 1 }),
      makeSession({ id: 'older', minutesAgo: 4 }),
      makeSession({ id: 'oldest', minutesAgo: 10 }),
    ]

    await checkForAutoJoin()

    expect(router.push).toHaveBeenCalledTimes(1)
    expect(router.currentRoute.value.path).toBe(
      '/session/math/algebra-one/oldest'
    )
    expect(vi.getTimerCount()).toBe(0)
  })

  it('joins the oldest session as soon as it crosses the wait time', async () => {
    useVolunteerStore().allOpenSessions = [
      makeSession({ id: 'oldest', minutesAgo: 2 }),
      makeSession({ id: 'newest', minutesAgo: 0 }),
    ]

    await checkForAutoJoin()
    await vi.advanceTimersByTimeAsync(ONE_MINUTE)
    await flushPromises()

    expect(router.push).toHaveBeenCalledTimes(1)
    expect(router.currentRoute.value.path).toBe(
      '/session/math/algebra-one/oldest'
    )
  })

  it('uses the current store sessions when the scheduled recheck runs', async () => {
    useVolunteerStore().allOpenSessions = [
      makeSession({ id: 'removed', minutesAgo: 2 }),
    ]

    await checkForAutoJoin()

    useVolunteerStore().allOpenSessions = [
      makeSession({ id: 'replacement', minutesAgo: 2 }),
    ]

    await vi.advanceTimersByTimeAsync(ONE_MINUTE)
    await flushPromises()

    expect(router.push).toHaveBeenCalledTimes(1)
    expect(router.currentRoute.value.path).toBe(
      '/session/math/algebra-one/replacement'
    )
    expect(vi.getTimerCount()).toBe(0)
  })

  it('does not join on a page where auto-join is disabled', async () => {
    useVolunteerStore().allOpenSessions = [
      makeSession({ id: 's1', minutesAgo: 5 }),
    ]
    await router.replace('/training')

    await checkForAutoJoin()

    expect(router.currentRoute.value.path).toBe('/training')
    expect(router.push).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('waits for the post-session cooldown to expire before joining', async () => {
    useVolunteerStore().allOpenSessions = [
      makeSession({ id: 's1', minutesAgo: 5 }),
    ]
    useAutoJoinVolunteerStore().startCooldown(ONE_MINUTE)

    await checkForAutoJoin()
    await vi.advanceTimersByTimeAsync(ONE_MINUTE - 1)
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/dashboard')
    expect(router.push).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(1)

    await vi.advanceTimersByTimeAsync(1)
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/session/math/algebra-one/s1')
    expect(router.push).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('does not join for a volunteer who is not an America Counts volunteer', async () => {
    useVolunteerStore().allOpenSessions = [
      makeSession({ id: 's1', minutesAgo: 5 }),
    ]
    useUserStore().setUser({
      ...useUserStore().user,
      sponsorships: [],
    })

    await checkForAutoJoin()

    expect(router.currentRoute.value.path).toBe('/dashboard')
    expect(router.push).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('fws volunteers', () => {
  beforeEach(() => {
    useUserStore().setUser({
      ...useUserStore().user,
      subjects: ['physics', 'algebraOne'],
      mutedSubjectAlerts: [],
      sponsorships: [{ key: 'fws' }],
    })
  })

  it('joins a certified session outside the America Counts subjects and grades', async () => {
    useVolunteerStore().allOpenSessions = [
      makeSession({
        id: 's1',
        minutesAgo: 5,
        subTopic: 'physics',
        currentGradeName: '11th',
      }),
    ]

    await checkForAutoJoin()

    expect(router.push).toHaveBeenCalledTimes(1)
    expect(router.currentRoute.value.path).toBe('/session/math/physics/s1')
  })

  it('does not join a session in a subject the volunteer is not certified in', async () => {
    useVolunteerStore().allOpenSessions = [
      makeSession({ id: 's1', minutesAgo: 5, subTopic: 'chemistry' }),
    ]

    await checkForAutoJoin()

    expect(router.push).not.toHaveBeenCalled()
  })
})

describe('getAutoJoinGroupKey', () => {
  it('returns null when the user has no auto-join sponsorship', () => {
    expect(getAutoJoinGroupKey({ sponsorships: [{ key: 'other' }] })).toBeNull()
    expect(getAutoJoinGroupKey(undefined)).toBeNull()
  })

  it('returns america-counts when the user has both sponsorships', () => {
    expect(
      getAutoJoinGroupKey({
        sponsorships: [{ key: 'fws' }, { key: 'america-counts' }],
      })
    ).toBe('america-counts')
  })
})

describe('isEligibleSession', () => {
  const volunteer = { subjects: ['physics', 'algebraOne'] }

  it('gates america-counts by subtopic and grade level', () => {
    const groupKey = 'america-counts'
    expect(
      isEligibleSession({
        volunteer,
        groupKey,
        session: {
          subTopic: 'algebraOne',
          student: { currentGradeName: '8th' },
        },
      })
    ).toBe(true)
    expect(
      isEligibleSession({
        volunteer,
        groupKey,
        session: { subTopic: 'physics', student: { currentGradeName: '8th' } },
      })
    ).toBe(false)
    expect(
      isEligibleSession({
        volunteer,
        groupKey,
        session: {
          subTopic: 'algebraOne',
          student: { currentGradeName: '11th' },
        },
      })
    ).toBe(false)
  })

  it('keeps uncertified (locked) sessions visible for fws', () => {
    expect(
      isEligibleSession({
        volunteer,
        groupKey: 'fws',
        session: {
          subTopic: 'chemistry',
          student: { currentGradeName: '11th' },
        },
      })
    ).toBe(true)
  })

  it('hides muted subjects for fws', () => {
    expect(
      isEligibleSession({
        volunteer: { ...volunteer, mutedSubjectAlerts: ['physics'] },
        groupKey: 'fws',
        session: { subTopic: 'physics', student: { currentGradeName: '11th' } },
      })
    ).toBe(false)
  })

  it('does not gate fws by subtopic or grade level', () => {
    expect(
      isEligibleSession({
        volunteer,
        groupKey: 'fws',
        session: { subTopic: 'physics', student: { currentGradeName: '11th' } },
      })
    ).toBe(true)
  })
})
