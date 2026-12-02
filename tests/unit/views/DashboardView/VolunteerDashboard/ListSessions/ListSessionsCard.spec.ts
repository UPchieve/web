import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import router from '@/router'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useSessionStore } from '@/stores/session'
import { useUserStore } from '@/stores/user'
import ListSessionsCard from '@/views/DashboardView/VolunteerDashboard/ListSessions/ListSessionsCard.vue'

function getWrapper({ isQueueEligible }: { isQueueEligible: boolean }) {
  setActivePinia(createPinia())
  useUserStore().setUser({
    id: 'coach-1',
    userType: 'volunteer',
    isOnboarded: true,
    isApproved: true,
  })
  useFeatureFlagsStore().multivariantFlags[
    POSTHOG_FEATURE_FLAGS.SESSION_OFFERS_COACH
  ] = isQueueEligible ? 'test' : 'control'
  useSessionStore().session = {}
  return mount(ListSessionsCard, {
    global: {
      plugins: [router],
      stubs: {
        QueueButton: true,
        ListSessions: true,
        Menu: true,
        WebNotificationsButton: true,
      },
    },
    props: { notificationsCardWasDismissed: false },
  })
}

describe('ListSessionsCard', () => {
  it.each([
    [true, true],
    [false, false],
  ])(
    'queue button renders when isQueueEligible is %s: %s',
    (isQueueEligible, rendered) => {
      const wrapper = getWrapper({ isQueueEligible })
      expect(wrapper.find('[data-testid="queue-button"]').exists()).toBe(
        rendered
      )
    }
  )
})
