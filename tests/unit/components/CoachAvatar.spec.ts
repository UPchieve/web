import CoachAvatar from '@/components/CoachAvatar.vue'
import PresenceDot from '@/components/PresenceDot.vue'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'
import type { VolunteerStatus } from '@/types/users'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

function mountAvatar(
  props: { status?: VolunteerStatus; size?: number } = {},
  slots: Record<string, string> = {}
) {
  return mount(CoachAvatar, { props, slots })
}

function mockCoachStatusFlag(isEnabled: boolean) {
  useFeatureFlagsStore().toggleFlags[POSTHOG_FEATURE_FLAGS.SHOW_COACH_STATUS] =
    isEnabled
}

describe('CoachAvatar', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders the badge slot only when one is passed', () => {
    expect(
      mountAvatar().find('[data-testid="coach-avatar-badge"]').exists()
    ).toBe(false)

    const wrapper = mountAvatar({}, { badge: '<span>Star</span>' })
    expect(wrapper.find('[data-testid="coach-avatar-badge"]').text()).toBe(
      'Star'
    )
  })

  it('shows the presence dot when there is a status and the flag is on', () => {
    mockCoachStatusFlag(true)
    const dot = mountAvatar({ status: 'online' }).findComponent(PresenceDot)

    expect(dot.exists()).toBe(true)
    expect(dot.props('status')).toBe('online')
  })

  it('hides the presence dot when the flag is off or there is no status', () => {
    mockCoachStatusFlag(true)
    expect(mountAvatar().findComponent(PresenceDot).exists()).toBe(false)

    mockCoachStatusFlag(false)
    expect(
      mountAvatar({ status: 'online' }).findComponent(PresenceDot).exists()
    ).toBe(false)
  })

  it('is 70px by default', () => {
    const avatar = mountAvatar().find('[data-testid="coach-avatar"]')
    expect(avatar.attributes('style')).toContain('width: 70px')
    expect(avatar.attributes('style')).toContain('height: 70px')
  })

  it('can be made a different size', () => {
    const avatar = mountAvatar({ size: 56 }).find(
      '[data-testid="coach-avatar"]'
    )
    expect(avatar.attributes('style')).toContain('width: 56px')
    expect(avatar.attributes('style')).toContain('height: 56px')
  })
})
