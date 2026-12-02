import { describe, expect, test, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'

import AnalyticsService from '@/services/AnalyticsService'
import NetworkService from '@/services/NetworkService'
import JoinClassModal from '@/views/JoinClassModal.vue'
import { useUserStore } from '@/stores/user'
import {
  networkErrorFromServer,
  networkFailure,
} from '../helpers/network-error'

type AddStudentToClass = Awaited<
  ReturnType<typeof NetworkService.addStudentToClass>
>

describe('JoinClassModal', () => {
  test('opens the class the student just joined', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/:path(.*)*', component: { template: '<div />' } }],
    })
    await router.push('/classes/class-they-were-on')
    let urlAtReload: string | undefined
    vi.spyOn(router, 'go').mockImplementation(() => {
      urlAtReload = router.currentRoute.value.fullPath
    })
    vi.spyOn(AnalyticsService, 'captureEvent').mockImplementation(() => {})
    vi.spyOn(NetworkService, 'addStudentToClass').mockResolvedValue({
      teacherClass: { id: 'joined-class' },
    } as AddStudentToClass)
    useUserStore().setUser({ email: 'sam@example.com', gradeLevel: '9th' })
    const wrapper = mount(JoinClassModal, {
      props: { closeModal: () => {} },
      global: {
        plugins: [router],
      },
    })

    await wrapper.get('input').setValue('ABC123')
    await wrapper.get('[data-testid="button-submit"]').trigger('click')
    await flushPromises()

    expect(urlAtReload).toBe('/classes/joined-class')
  })

  test.each([
    [
      'a server error',
      networkErrorFromServer(500, { err: 'Server said no' }),
      'Server said no',
    ],
    [
      'an invalid class code',
      networkErrorFromServer(422, { err: 'ignored' }),
      'Invalid class code ABC123',
    ],
    ['no response', networkFailure(), 'Something went wrong'],
  ])('shows the error for %s', async (_, rejection, expected) => {
    vi.spyOn(AnalyticsService, 'captureEvent').mockImplementation(() => {})
    vi.spyOn(NetworkService, 'addStudentToClass').mockRejectedValue(rejection)
    useUserStore().setUser({ email: 'sam@example.com', gradeLevel: '9th' })
    const wrapper = mount(JoinClassModal, {
      props: { closeModal: () => {} },
      global: {
        plugins: [
          createRouter({
            history: createMemoryHistory(),
            routes: [
              { path: '/:path(.*)*', component: { template: '<div />' } },
            ],
          }),
        ],
      },
    })

    await wrapper.get('[data-testid="input-class-code"]').setValue('ABC123')
    await wrapper.get('[data-testid="button-submit"]').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain(expected)
  })
})
