import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AnalyticsService from '@/services/AnalyticsService'
import FeatureFlagService from '@/services/FeatureFlagService'
import vuexStore from '@/store'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'
import { useFeatureFlagsStore } from '@/stores/feature-flags'

const { gleapIdentify } = vi.hoisted(() => ({ gleapIdentify: vi.fn() }))

vi.mock('gleap', () => ({
  default: {
    initialize: vi.fn(),
    disableConsoleLogOverwrite: vi.fn(),
    getInstance: () => ({ softReInitialize: vi.fn() }),
    on: vi.fn(),
    identify: gleapIdentify,
  },
}))
vi.mock('posthog-js', () => ({ default: {} }))
vi.mock('@/config', () => ({ default: { gleapSdkKey: 'key' } }))

describe('`featureFlags` store', () => {
  beforeEach(() => {
    vi.spyOn(FeatureFlagService, 'configureFlagPolling').mockImplementation(
      () => {}
    )
    vi.spyOn(FeatureFlagService, 'isFeatureEnabled').mockReturnValue(undefined)
    vi.spyOn(FeatureFlagService, 'getFeatureFlag').mockReturnValue(undefined)
    vi.spyOn(FeatureFlagService, 'getFeatureFlagPayload').mockReturnValue(
      undefined
    )
  })

  describe('updateFlags', () => {
    it('takes each flag from PostHog and keeps the default where PostHog has no answer', () => {
      const store = useFeatureFlagsStore()
      vi.spyOn(FeatureFlagService, 'isFeatureEnabled').mockImplementation(
        (flag) =>
          flag === POSTHOG_FEATURE_FLAGS.DIRECT_MESSAGES ? true : undefined
      )
      vi.spyOn(FeatureFlagService, 'getFeatureFlag').mockImplementation(
        (flag) =>
          flag === POSTHOG_FEATURE_FLAGS.AI_TUTOR ? 'stand-alone' : undefined
      )
      vi.spyOn(FeatureFlagService, 'getFeatureFlagPayload').mockImplementation(
        (flag) =>
          flag === POSTHOG_FEATURE_FLAGS.NTHS_APPLICATION_PAGE
            ? { closesAt: '2026-10-31' }
            : undefined
      )

      store.updateFlags()

      expect(store.isDirectMessagesEnabled).toBe(true)
      expect(store.isShowCoachStatusEnabled).toBe(false)
      expect(store.shouldShowStudentToVolunteerHoursPage).toBe(false)
      expect(store.aiTutor).toBe('stand-alone')
      expect(store.studentToVolunteerHoursPageVariant).toBe('control')
      expect(store.nthsApplicationsCloseAt).toBe('2026-10-31')
      expect(store.americaCountsAutoJoinDelayPayload).toBe(1000 * 60 * 3)
      expect(FeatureFlagService.configureFlagPolling).toHaveBeenCalled()
    })
  })

  describe('Gleap sync', () => {
    afterEach(() => {
      vuexStore.commit('user/setUser', {})
    })

    it('sends the prefixed toggle and multivariant flags to Gleap after updateFlags', async () => {
      vuexStore.state.user.user = { id: 'user-1' } as never
      await AnalyticsService.init()
      const store = useFeatureFlagsStore()
      vi.spyOn(FeatureFlagService, 'isFeatureEnabled').mockImplementation(
        (flag) =>
          flag === POSTHOG_FEATURE_FLAGS.DIRECT_MESSAGES ? true : undefined
      )
      vi.spyOn(FeatureFlagService, 'getFeatureFlag').mockImplementation(
        (flag) =>
          flag === POSTHOG_FEATURE_FLAGS.AI_TUTOR ? 'stand-alone' : undefined
      )

      store.updateFlags()

      expect(gleapIdentify).toHaveBeenCalledTimes(1)
      const [userId, { customData }] = gleapIdentify.mock.calls[0]
      expect(userId).toBe('user-1')
      expect(customData).toMatchObject({
        [`ph-ff-${POSTHOG_FEATURE_FLAGS.DIRECT_MESSAGES}`]: true,
        [`ph-ff-${POSTHOG_FEATURE_FLAGS.AI_TUTOR}`]: 'stand-alone',
      })
      expect(Object.keys(customData)).not.toContain(
        `ph-ff-${POSTHOG_FEATURE_FLAGS.DOWNTIME_BANNER}`
      )
    })
  })
})
