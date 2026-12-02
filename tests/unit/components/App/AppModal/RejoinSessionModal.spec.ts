import { beforeEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import RejoinSessionModal from '@/components/App/AppModal/RejoinSessionModal.vue'
import { useAppStore } from '@/stores/app'
import { useAppModalStore } from '@/stores/app/modal'
import { useSessionStore } from '@/stores/session'
import { useUserStore } from '@/stores/user'
import SessionService from '@/services/SessionService'
import ButtonTemplate from '@/components/ButtonTemplate.vue'

const makeRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:path(.*)*', component: { template: '<div />' } }],
  })

beforeEach(() => {
  setActivePinia(createPinia())
  vi.restoreAllMocks()
  vi.spyOn(SessionService, 'endAndExitSession').mockResolvedValue(
    undefined as never
  )
  useUserStore().setUser({ id: 'user-1', userType: 'student' })
  useSessionStore().setSession({
    id: 'session-1',
    _id: 'session-1',
    type: 'math',
    subTopic: 'algebraOne',
    student: {
      _id: 'user-1',
      id: 'user-1',
      firstname: 'Sam',
      firstName: 'Sam',
    },
  })
  useAppStore().mobileModeChange(true)
  useAppModalStore().show({ component: 'RejoinSessionModal' })
})

const mountModal = () => {
  const router = makeRouter()
  return {
    router,
    wrapper: mount(RejoinSessionModal, { global: { plugins: [router] } }),
  }
}

it('returns to the session', async () => {
  const { router, wrapper } = mountModal()

  await wrapper.findAllComponents(ButtonTemplate)[0].trigger('click')
  await flushPromises()

  expect(router.currentRoute.value.fullPath).toBe(
    '/session/math/algebra-one/session-1'
  )
})

it('ends the chat', async () => {
  const { wrapper } = mountModal()

  await wrapper.findAllComponents(ButtonTemplate)[1].trigger('click')

  expect(SessionService.endAndExitSession).toHaveBeenCalled()
})

it('hides itself once mobile mode turns off', async () => {
  mountModal()

  useAppStore().mobileModeChange(false)
  await flushPromises()

  expect(useAppModalStore().isShown).toBe(false)
})
