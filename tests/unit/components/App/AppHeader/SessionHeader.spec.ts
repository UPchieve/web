import { beforeEach, expect, it, vi } from 'vitest'
import { RouterLinkStub, shallowMount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import SessionHeader from '@/components/App/AppHeader/SessionHeader.vue'
import ReportSessionButton from '@/components/ReportSessionButton.vue'
import { useSessionStore } from '@/stores/session'
import { useUserStore } from '@/stores/user'

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: () => ({ name: 'SessionView' }),
}))

beforeEach(() => {
  setActivePinia(createPinia())
})

it.each([
  { userType: 'student', volunteerJoinedAt: undefined, showsReport: false },
  {
    userType: 'student',
    volunteerJoinedAt: new Date().toISOString(),
    showsReport: true,
  },
  {
    userType: 'volunteer',
    volunteerJoinedAt: new Date().toISOString(),
    showsReport: true,
  },
])(
  'shows Report to a $userType when volunteerJoinedAt is $volunteerJoinedAt: $showsReport',
  ({ userType, volunteerJoinedAt, showsReport }) => {
    useUserStore().setUser({ userType })
    useSessionStore().setSession({
      id: 'session-1',
      createdAt: new Date().toISOString(),
      volunteerJoinedAt,
    })

    const wrapper = shallowMount(SessionHeader, {
      global: { stubs: { RouterLink: RouterLinkStub } },
    })

    expect(wrapper.findComponent(ReportSessionButton).exists()).toBe(
      showsReport
    )
  }
)
