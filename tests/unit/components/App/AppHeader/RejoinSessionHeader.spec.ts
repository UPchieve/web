import { beforeEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import RejoinSessionHeader from '@/components/App/AppHeader/RejoinSessionHeader.vue'
import { useAppStore } from '@/stores/app'
import { useAppModalStore } from '@/stores/app/modal'
import { useSessionStore } from '@/stores/session'
import { useUserStore } from '@/stores/user'
import SessionService from '@/services/SessionService'
import UserService from '@/services/UserService'
import ButtonTemplate from '@/components/ButtonTemplate.vue'

beforeEach(() => {
  setActivePinia(createPinia())
  vi.restoreAllMocks()
  vi.spyOn(UserService, 'switchActiveRole').mockResolvedValue(
    undefined as never
  )
  vi.spyOn(SessionService, 'endAndExitSession').mockResolvedValue(
    undefined as never
  )
})

const makeRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:path(.*)*', component: { template: '<div />' } }],
  })

function mountHeader(userType: string, studentId: string) {
  useUserStore().setUser({ id: 'user-1', userType })
  useSessionStore().setSession({
    id: 'session-1',
    _id: 'session-1',
    type: 'math',
    subTopic: 'algebraOne',
    student: {
      _id: studentId,
      id: studentId,
      firstname: 'Sam',
      firstName: 'Sam',
    },
  })
  const router = makeRouter()
  return {
    router,
    wrapper: mount(RejoinSessionHeader, {
      global: { plugins: [router] },
    }),
  }
}

it.each([
  { userType: 'student', studentId: 'user-1', switchedTo: undefined },
  { userType: 'volunteer', studentId: 'user-1', switchedTo: 'student' },
])(
  'rejoins as $userType, switching role to $switchedTo',
  async ({ userType, studentId, switchedTo }) => {
    const { router, wrapper } = mountHeader(userType, studentId)

    await wrapper.findAllComponents(ButtonTemplate)[1].trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.fullPath).toBe(
      '/session/math/algebra-one/session-1'
    )
    if (switchedTo) {
      expect(UserService.switchActiveRole).toHaveBeenCalledWith(switchedTo)
    } else {
      expect(UserService.switchActiveRole).not.toHaveBeenCalled()
    }
  }
)

it('ends the chat', async () => {
  const { wrapper } = mountHeader('student', 'user-1')

  await wrapper.findAllComponents(ButtonTemplate)[0].trigger('click')

  expect(SessionService.endAndExitSession).toHaveBeenCalled()
})

it('opens the rejoin modal from the mobile header', async () => {
  useAppStore().mobileModeChange(true)
  const { wrapper } = mountHeader('student', 'user-1')

  await wrapper.getComponent(ButtonTemplate).trigger('click')

  expect(useAppModalStore().component).toBe('RejoinSessionModal')
})
