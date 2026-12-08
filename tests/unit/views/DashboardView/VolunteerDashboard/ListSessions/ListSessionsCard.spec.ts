import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import router from '@/router'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useSessionStore, type SessionState } from '@/stores/session'
import { useUserStore } from '@/stores/user'
import ListSessionsCard from '@/views/DashboardView/VolunteerDashboard/ListSessions/ListSessionsCard.vue'

function getWrapper({
  isEligibleToJoinQueue = true,
  isSessionAlive = false,
}: {
  isEligibleToJoinQueue?: boolean
  isSessionAlive?: boolean
} = {}) {
  setActivePinia(createPinia())
  useUserStore().setUser({
    id: 'coach-1',
    userType: 'volunteer',
    isOnboarded: true,
    isApproved: true,
  })
  useFeatureFlagsStore().multivariantFlags[
    POSTHOG_FEATURE_FLAGS.SESSION_OFFERS_COACH
  ] = isEligibleToJoinQueue ? 'test' : 'control'
  useSessionStore().session = {}
  if (isSessionAlive) {
    useSessionStore().setSession({
      createdAt: new Date().toISOString(),
    } as SessionState)
  }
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
    'queue button renders when isEligibleToJoinQueue is %s: %s',
    (isEligibleToJoinQueue, rendered) => {
      const wrapper = getWrapper({ isEligibleToJoinQueue })
      expect(wrapper.find('[data-testid="queue-button"]').exists()).toBe(
        rendered
      )
    }
  )

  it.each([
    [false, true],
    [true, false],
  ])(
    'popout button renders when isSessionAlive is %s: %s',
    (isSessionAlive, rendered) => {
      const wrapper = getWrapper({ isSessionAlive })
      expect(wrapper.find('[data-testid="queue-drawer-popout"]').exists()).toBe(
        rendered
      )
    }
  )
})
