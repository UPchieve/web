import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useUserStore } from '@/stores/user'
import { useSessionOfferStore } from '@/stores/session-offer'
import { useSessionStore, type SessionState } from '@/stores/session'
import { useNotificationsStore } from '@/stores/notifications'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import AttentionBoxes from '@/components/AttentionBoxes.vue'
import { socket } from '@/socket'
import router from '@/router'
import sendWebNotification from '@/utils/send-web-notification'
import { showToast } from '@/utils/toast'
import NetworkService, { axiosInstance } from '@/services/NetworkService'
import { getClientUUID } from '@/services/PresenceService'
import LoggerService from '@/services/LoggerService'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS, POSTHOG_FEATURE_FLAGS } from '@/consts'
import { USER_BAN_TYPES } from '@/constants/user'
import type { JoinQueueResultPublic } from '@upchieve/api-contracts/volunteers'
import type { CheckIn } from '@/types/sessions'

vi.mock('@/socket', () => ({ socket: { emit: vi.fn() } }))
vi.mock('@/router', () => ({ default: { push: vi.fn() } }))
vi.mock('@/services/AnalyticsService')
vi.mock('@/services/PresenceService')
vi.mock('@/utils/send-web-notification')
vi.mock('@/utils/toast')

enableAutoUnmount(afterEach)

const webNotification = { close: vi.fn() }
// the API sends an ISO string; the store keeps a Date
const JOINED_AT_ISO = '2026-11-13T15:00:00.000Z'

beforeEach(() => {
  vi.resetAllMocks()
  setActivePinia(createPinia())
  vi.mocked(sendWebNotification).mockReturnValue(
    webNotification as unknown as Notification
  )
  vi.spyOn(LoggerService, 'noticeError').mockImplementation(() => {})
})

function buildOffer(overrides = {}) {
  return {
    sessionId: 'session-1',
    subject: 'algebraOne',
    subjectDisplayName: 'Algebra 1',
    topic: 'math',
    studentFirstName: 'Ada',
    expiresAt: new Date(Date.now() + 30_000).toISOString(),
    ...overrides,
  }
}

function offerNotification() {
  return useNotificationsStore().notifications.find(
    ({ type }) => type === 'session-offer'
  )!
}

describe('show', () => {
  it('shows the offer at the front of the attention boxes', () => {
    useNotificationsStore().add({ id: 'other', title: 'Other' })

    useSessionOfferStore().show(buildOffer())

    expect(useNotificationsStore().notifications[0]).toBe(offerNotification())
    expect(offerNotification()).toMatchObject({
      title: 'Algebra 1',
      description: 'Ada',
      modal: true,
      dismissOnBackdropClick: true,
      countdown: true,
    })
  })

  it("includes the student's grade level when there is one", () => {
    useSessionOfferStore().show(buildOffer({ studentGradeLevel: '9th' }))

    expect(offerNotification().description).toBe('Ada · 9th')
  })

  it('counts down to when the offer expires', () => {
    useSessionOfferStore().show(buildOffer())

    const { duration } = offerNotification()
    expect(duration).toBeGreaterThanOrEqual(29_000)
    expect(duration).toBeLessThanOrEqual(30_000)
  })

  it('sends a web notification about who is asking', () => {
    useSessionOfferStore().show(buildOffer())

    expect(sendWebNotification).toHaveBeenCalledWith(
      'Ada has requested an Algebra 1 tutor',
      expect.anything(),
      { type: 'session-offer', sessionId: 'session-1' }
    )
  })

  it('does not show while the coach is in a live session', () => {
    useSessionStore().setSession({
      createdAt: new Date().toISOString(),
    } as SessionState)

    useSessionOfferStore().show(buildOffer())

    expect(useSessionOfferStore().offer).toBeNull()
    expect(useNotificationsStore().notifications).toHaveLength(0)
  })

  it('replaces an offer that is already showing', () => {
    useSessionOfferStore().show(buildOffer())

    useSessionOfferStore().show(buildOffer({ sessionId: 'session-2' }))

    expect(useSessionOfferStore().offer?.sessionId).toBe('session-2')
    expect(useNotificationsStore().notifications).toHaveLength(1)
    expect(webNotification.close).toHaveBeenCalledTimes(1)
  })
})

describe('clear', () => {
  it('removes the offer, its attention box, and its web notification', () => {
    useSessionOfferStore().show(buildOffer())

    useSessionOfferStore().clear('session-1')

    expect(useSessionOfferStore().offer).toBeNull()
    expect(useNotificationsStore().notifications).toHaveLength(0)
    expect(webNotification.close).toHaveBeenCalledTimes(1)
  })

  it('keeps the offer when a different session is cleared', () => {
    useSessionOfferStore().show(buildOffer())

    useSessionOfferStore().clear('session-2')

    expect(useSessionOfferStore().offer?.sessionId).toBe('session-1')
    expect(useNotificationsStore().notifications).toHaveLength(1)
  })
})

describe('responding to the offer', () => {
  it('declines the offer when the coach passes', () => {
    useSessionOfferStore().show(buildOffer())

    offerNotification().secondaryCta!.action!()

    expect(socket.emit).toHaveBeenCalledTimes(1)
    expect(socket.emit).toHaveBeenCalledWith('session-offer:decline', {
      sessionId: 'session-1',
    })
    expect(useSessionOfferStore().offer).toBeNull()
    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
      EVENTS.VOLUNTEER_DISMISSED_NOTIFICATION
    )
  })

  it('goes to the offered session when the coach accepts', () => {
    useSessionOfferStore().show(buildOffer())

    offerNotification().cta!.action()

    expect(router.push).toHaveBeenCalledWith(
      '/session/math/algebra-one/session-1'
    )
    expect(useSessionOfferStore().offer).toBeNull()
    expect(socket.emit).not.toHaveBeenCalled()
    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
      EVENTS.VOLUNTEER_JOINED_SESSION_FROM_NOTIFICATION
    )
  })

  it('clears the offer without declining it when the countdown ends', () => {
    useSessionOfferStore().show(buildOffer())

    offerNotification().onExpire!()

    expect(useSessionOfferStore().offer).toBeNull()
    expect(socket.emit).not.toHaveBeenCalled()
  })
})

describe('check-in', () => {
  function buildCheckIn(overrides = {}) {
    return {
      reason: 'missed offer' as const,
      expiresAt: new Date(Date.now() + 30_000).toISOString(),
      ...overrides,
    }
  }

  function checkInNotification() {
    return useNotificationsStore().notifications.find(
      ({ type }) => type === 'queue-check-in'
    )!
  }

  function mockQueueStatus(checkIn: CheckIn | null) {
    vi.spyOn(NetworkService, 'getVolunteerQueueStatus').mockResolvedValue({
      isInQueue: true,
      inQueueSince: JOINED_AT_ISO,
      checkIn,
    })
  }

  beforeEach(() => {
    vi.spyOn(NetworkService, 'checkInToVolunteerQueue').mockResolvedValue({
      checkedIn: true,
    })
    vi.spyOn(NetworkService, 'leaveVolunteerQueue').mockResolvedValue()
  })

  describe('showCheckIn', () => {
    it('shows the check-in in front, counting down to when subway takes the coach out of the queue', () => {
      useNotificationsStore().add({ id: 'other', title: 'Other' })

      useSessionOfferStore().showCheckIn(buildCheckIn())

      expect(useNotificationsStore().notifications[0]).toBe(
        checkInNotification()
      )
      const { countdown, duration } = checkInNotification()
      expect(countdown).toBe(true)
      expect(duration).toBeGreaterThanOrEqual(29_000)
      expect(duration).toBeLessThanOrEqual(30_000)
      expect(sendWebNotification).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ requireInteraction: true }),
        { type: 'queue-check-in', reason: 'missed offer' }
      )
    })

    it.each([
      ['missed offer', 'A session offer ran out'],
      ['idle', "You've been away for a while"],
    ] as const)(
      'explains why a coach who was asked to check in for %s needs to',
      (reason, description) => {
        useSessionOfferStore().showCheckIn(buildCheckIn({ reason }))

        expect(checkInNotification().description).toContain(description)
        expect(sendWebNotification).toHaveBeenCalledWith(
          expect.any(String),
          expect.anything(),
          { type: 'queue-check-in', reason }
        )
      }
    )

    it('does not show while the coach is in a live session', () => {
      useSessionStore().setSession({
        createdAt: new Date().toISOString(),
      } as SessionState)

      useSessionOfferStore().showCheckIn(buildCheckIn())

      expect(useNotificationsStore().notifications).toHaveLength(0)
      expect(sendWebNotification).not.toHaveBeenCalled()
    })

    it('stays behind an offer that is showing', () => {
      useSessionOfferStore().show(buildOffer())

      useSessionOfferStore().showCheckIn(buildCheckIn())

      expect(useNotificationsStore().notifications[0]).toBe(offerNotification())
      expect(useNotificationsStore().notifications[1]).toBe(
        checkInNotification()
      )
    })
  })

  describe('responding to the check-in', () => {
    function mountCheckIn() {
      useSessionOfferStore().showCheckIn(buildCheckIn())
      return mount(AttentionBoxes)
    }

    async function click(
      wrapper: ReturnType<typeof mountCheckIn>,
      selector: string
    ) {
      await wrapper.find(selector).trigger('click')
      await flushPromises()
    }

    it("tells subway the coach is here when they click I'm here", async () => {
      const wrapper = mountCheckIn()

      await click(wrapper, '.cta-action')

      expect(NetworkService.checkInToVolunteerQueue).toHaveBeenCalledTimes(1)
      expect(NetworkService.leaveVolunteerQueue).not.toHaveBeenCalled()
      expect(checkInNotification()).toBeUndefined()
      expect(webNotification.close).toHaveBeenCalledTimes(1)
      expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
        EVENTS.OFFERS_CHECKED_IN,
        { reason: 'missed offer' }
      )
    })

    it('closes and reloads the queue status when subway no longer holds the coach', async () => {
      vi.mocked(NetworkService.checkInToVolunteerQueue).mockResolvedValue({
        checkedIn: false,
      })
      vi.spyOn(NetworkService, 'getVolunteerQueueStatus').mockResolvedValue({
        isInQueue: false,
        inQueueSince: null,
        checkIn: null,
      })
      const wrapper = mountCheckIn()

      await click(wrapper, '.cta-action')

      expect(checkInNotification()).toBeUndefined()
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
      expect(useSessionOfferStore().queueJoiningState).toBe('not in queue')
      expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
        EVENTS.OFFERS_CHECK_IN_REJECTED,
        { reason: 'missed offer' }
      )
      expect(AnalyticsService.captureEvent).not.toHaveBeenCalledWith(
        EVENTS.OFFERS_CHECKED_IN,
        expect.anything()
      )
    })

    it('leaves the queue when the coach clicks Leave queue', async () => {
      const wrapper = mountCheckIn()

      await click(wrapper, '.cta-secondary-action')

      expect(NetworkService.leaveVolunteerQueue).toHaveBeenCalledTimes(1)
      expect(NetworkService.checkInToVolunteerQueue).not.toHaveBeenCalled()
      expect(checkInNotification()).toBeUndefined()
      expect(useSessionOfferStore().queueJoiningState).toBe('not in queue')
    })

    it("stays open with an error the coach can retry when I'm here fails", async () => {
      vi.mocked(NetworkService.checkInToVolunteerQueue).mockRejectedValue(
        new Error('network down')
      )
      const wrapper = mountCheckIn()

      await click(wrapper, '.cta-action')

      expect(checkInNotification()).toBeDefined()
      expect(wrapper.find('[role="alert"]').exists()).toBe(true)
      expect(wrapper.find('.cta-action').attributes('disabled')).toBeUndefined()
      expect(webNotification.close).not.toHaveBeenCalled()
    })

    it('stays open with an error when leaving the queue fails', async () => {
      vi.mocked(NetworkService.leaveVolunteerQueue).mockRejectedValue(
        new Error('network down')
      )
      const wrapper = mountCheckIn()

      await click(wrapper, '.cta-secondary-action')

      expect(checkInNotification()).toBeDefined()
      expect(wrapper.find('[role="alert"]').exists()).toBe(true)
      expect(useSessionOfferStore().queueJoiningState).toBe('leave failed')
    })

    it('ignores clicks outside the check-in', async () => {
      const wrapper = mountCheckIn()

      await click(wrapper, '.backdrop')

      expect(NetworkService.leaveVolunteerQueue).not.toHaveBeenCalled()
      expect(checkInNotification()).toBeDefined()
    })

    it('clears the check-in without calling subway when the countdown ends', () => {
      useSessionOfferStore().showCheckIn(buildCheckIn())

      checkInNotification().onExpire!()

      expect(NetworkService.checkInToVolunteerQueue).not.toHaveBeenCalled()
      expect(NetworkService.leaveVolunteerQueue).not.toHaveBeenCalled()
      expect(checkInNotification()).toBeUndefined()
      expect(webNotification.close).toHaveBeenCalledTimes(1)
    })
  })

  it('clears the check-in when subway takes the coach out of the queue', () => {
    useSessionOfferStore().showCheckIn(buildCheckIn())

    useSessionOfferStore().onLeftQueue('missed check-in')

    expect(useNotificationsStore().notifications).toHaveLength(0)
    expect(webNotification.close).toHaveBeenCalledTimes(1)
    expect(useSessionOfferStore().leftQueueReason).toBe('missed check-in')
  })

  it('shows a pending check-in when loading the queue status', async () => {
    mockQueueStatus(buildCheckIn())

    await useSessionOfferStore().loadQueueStatus()

    expect(checkInNotification()).toBeDefined()
  })

  it('does not alert again when reloading a queue status with the same check-in', async () => {
    mockQueueStatus(buildCheckIn())

    await useSessionOfferStore().loadQueueStatus()
    await useSessionOfferStore().loadQueueStatus()

    expect(sendWebNotification).toHaveBeenCalledTimes(1)
    expect(useNotificationsStore().notifications).toHaveLength(1)
  })

  it('clears a check-in subway no longer has when reloading the queue status', async () => {
    useSessionOfferStore().showCheckIn(buildCheckIn())
    mockQueueStatus(null)

    await useSessionOfferStore().loadQueueStatus()

    expect(useNotificationsStore().notifications).toHaveLength(0)
    expect(webNotification.close).toHaveBeenCalledTimes(1)
  })

  it('clears the check-in and offer when the attention boxes are cleared for a session', () => {
    useSessionOfferStore().show(buildOffer())
    useSessionOfferStore().showCheckIn(buildCheckIn())

    useNotificationsStore().clear()

    expect(useSessionOfferStore().offer).toBeNull()
    expect(webNotification.close).toHaveBeenCalledTimes(2)
  })
})

describe('queue', () => {
  const JOINED_AT = new Date(JOINED_AT_ISO)

  const queueState = (store: ReturnType<typeof useSessionOfferStore>) =>
    store.queueJoiningState
  const inQueueSince = (store: ReturnType<typeof useSessionOfferStore>) =>
    store.inQueueSince
  const getStore = () => useSessionOfferStore()

  // a coach in the queue since JOINED_AT
  const queuedStore = () => {
    const store = useSessionOfferStore()
    store.queueJoiningState = 'joined'
    store.inQueueSince = JOINED_AT
    return store
  }

  describe('loadQueueStatus', () => {
    it('stores joined and when the coach joined the queue', async () => {
      vi.spyOn(NetworkService, 'getVolunteerQueueStatus').mockResolvedValue({
        isInQueue: true,
        inQueueSince: JOINED_AT_ISO,
        checkIn: null,
      })
      const store = getStore()

      await store.loadQueueStatus()

      expect(queueState(store)).toEqual('joined')
      expect(inQueueSince(store)).toEqual(JOINED_AT)
    })

    it('stores not in queue and clears inQueueSince when the coach is not in the queue', async () => {
      vi.spyOn(NetworkService, 'getVolunteerQueueStatus').mockResolvedValue({
        isInQueue: false,
        inQueueSince: null,
        checkIn: null,
      })
      const store = queuedStore()

      await store.loadQueueStatus()

      expect(queueState(store)).toEqual('not in queue')
      expect(inQueueSince(store)).toBeNull()
    })

    it('keeps the current state when the request fails', async () => {
      vi.spyOn(NetworkService, 'getVolunteerQueueStatus').mockRejectedValue(
        new Error('network down')
      )
      const store = queuedStore()

      await store.loadQueueStatus()

      expect(queueState(store)).toEqual('joined')
      expect(inQueueSince(store)).toEqual(JOINED_AT)
      expect(LoggerService.noticeError).toHaveBeenCalled()
    })
  })

  describe('joinQueue', () => {
    it('is joining while the request is in flight, then joined since the time subway sends', async () => {
      const clientUUID = crypto.randomUUID()
      vi.mocked(getClientUUID).mockReturnValue(clientUUID)
      let resolveJoin: () => void = () => {}
      vi.spyOn(NetworkService, 'joinVolunteerQueue').mockReturnValue(
        new Promise<JoinQueueResultPublic>(
          (resolve) =>
            (resolveJoin = () => resolve({ joinedAt: JOINED_AT_ISO }))
        )
      )
      const store = getStore()

      const joining = store.joinQueue()
      expect(NetworkService.joinVolunteerQueue).toHaveBeenCalledWith(clientUUID)
      expect(queueState(store)).toEqual('joining')
      resolveJoin()
      await joining

      expect(queueState(store)).toEqual('joined')
      expect(inQueueSince(store)).toEqual(JOINED_AT)
    })

    it.each([undefined, null])(
      'shows an error for a join time of %s',
      async (joinedAt) => {
        vi.spyOn(axiosInstance, 'post').mockResolvedValueOnce({
          data: { joinedAt },
        })
        vi.spyOn(NetworkService, 'getVolunteerQueueStatus')
        const store = getStore()

        await store.joinQueue()

        expect(queueState(store)).toEqual('join failed')
        expect(store.isInQueue).toBe(false)
        expect(inQueueSince(store)).toBeNull()
        expect(showToast).toHaveBeenCalledWith(
          "We couldn't add you to the queue. Please refresh and try again.",
          true
        )
        expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
          EVENTS.OFFERS_JOIN_QUEUE_FAILED
        )
      }
    )

    it('is join failed with no inQueueSince when the request fails', async () => {
      vi.spyOn(NetworkService, 'joinVolunteerQueue').mockRejectedValue(
        new Error('network down')
      )
      vi.spyOn(NetworkService, 'getVolunteerQueueStatus')
      const store = getStore()

      await store.joinQueue()

      expect(queueState(store)).toEqual('join failed')
      expect(inQueueSince(store)).toBeNull()
      expect(NetworkService.getVolunteerQueueStatus).not.toHaveBeenCalled()
      expect(LoggerService.noticeError).toHaveBeenCalled()
    })
  })

  describe('leaveQueue', () => {
    it('is leaving while the request is in flight, then not in queue with no inQueueSince', async () => {
      let resolveLeave: () => void = () => {}
      vi.spyOn(NetworkService, 'leaveVolunteerQueue').mockReturnValue(
        new Promise<void>((resolve) => (resolveLeave = resolve))
      )
      const store = queuedStore()

      const leaving = store.leaveQueue()
      expect(queueState(store)).toEqual('leaving')
      resolveLeave()
      await leaving

      expect(queueState(store)).toEqual('not in queue')
      expect(inQueueSince(store)).toBeNull()
    })

    it('is leave failed and keeps inQueueSince when the request fails', async () => {
      vi.spyOn(NetworkService, 'leaveVolunteerQueue').mockRejectedValue(
        new Error('network down')
      )
      const store = queuedStore()

      await store.leaveQueue()

      // the coach is still in the queue
      expect(queueState(store)).toEqual('leave failed')
      expect(inQueueSince(store)).toEqual(JOINED_AT)
      expect(LoggerService.noticeError).toHaveBeenCalled()
    })
  })

  describe('onLeftQueue', () => {
    it.each(['manually exited queue', 'inactive', 'joined session'] as const)(
      'sets the state to not in queue and clears inQueueSince when the reason is %s',
      (reason) => {
        const store = queuedStore()

        store.onLeftQueue(reason)

        expect(queueState(store)).toEqual('not in queue')
        expect(inQueueSince(store)).toBeNull()
        expect(store.leftQueueReason).toEqual(reason)
      }
    )
  })

  describe('isEligibleToJoinQueue', () => {
    const readyCoach = {
      userType: 'volunteer',
      isOnboarded: true,
      isApproved: true,
    }

    const setSessionOffersFlag = (value: string) => {
      useFeatureFlagsStore().multivariantFlags[
        POSTHOG_FEATURE_FLAGS.SESSION_OFFERS_COACH
      ] = value
    }

    // a ready-to-tutor coach, not in a session, targeted by the flag
    beforeEach(() => {
      useUserStore().setUser(readyCoach)
      setSessionOffersFlag('test')
    })

    it('Returns true for a ready-to-tutor coach who is not in a session and is targeted by the feature flag', () => {
      expect(getStore().isEligibleToJoinQueue).toBe(true)
    })

    it.each([
      ['not onboarded', { isOnboarded: false }],
      ['not approved', { isApproved: false }],
      ['not a volunteer', { userType: 'student' }],
    ])('Returns false if the coach is not ready to tutor (%s)', (_, user) => {
      useUserStore().setUser({ ...readyCoach, ...user })

      expect(getStore().isEligibleToJoinQueue).toBe(false)
    })

    it.each([USER_BAN_TYPES.COMPLETE, USER_BAN_TYPES.SHADOW])(
      'Returns false if the coach is %s-banned',
      (banType) => {
        useUserStore().setUser({ ...readyCoach, banType })

        expect(getStore().isEligibleToJoinQueue).toBe(false)
      }
    )

    it('Is still true for a live media-banned coach', () => {
      useUserStore().setUser({
        ...readyCoach,
        banType: USER_BAN_TYPES.LIVE_MEDIA,
      })

      expect(getStore().isEligibleToJoinQueue).toBe(true)
    })

    it('Returns false if the coach is in a session', () => {
      useSessionStore().setSession({
        createdAt: new Date().toISOString(),
      } as SessionState)

      expect(getStore().isEligibleToJoinQueue).toBe(false)
    })

    it('Is true again once the session has ended', () => {
      useSessionStore().setSession({
        createdAt: new Date().toISOString(),
        endedAt: new Date().toISOString(),
      } as SessionState)

      expect(getStore().isEligibleToJoinQueue).toBe(true)
    })

    it.each(['control', ''])(
      'Returns false if the coach is not targeted by the feature flag (%j)',
      (variant) => {
        setSessionOffersFlag(variant)

        expect(getStore().isEligibleToJoinQueue).toBe(false)
      }
    )
  })
})
