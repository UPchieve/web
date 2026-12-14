import { mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import CrossIcon from '@/assets/cross.svg'
import JourneyModal from '@/views/DashboardView/StudentDashboard/JourneyModal.vue'
import { beforeEach, describe, expect, test, vi } from 'vitest'

describe('JourneyModal', () => {
  let router: Router

  beforeEach(() => {
    vi.resetAllMocks()
    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/journeys', component: { template: '<div>Journeys</div>' } },
      ],
    })
  })

  const getWrapper = (closeModal = vi.fn()) => {
    return mount(JourneyModal, {
      global: { plugins: [router] },
      props: { closeModal },
    })
  }

  test('should close modal when the close icon is clicked', async () => {
    const closeModal = vi.fn()
    const wrapper = getWrapper(closeModal)

    await wrapper.findComponent(CrossIcon).trigger('click')

    expect(closeModal).toHaveBeenCalled()
  })

  test('should navigate to /journeys when handleStartJourney is called', async () => {
    const wrapper = getWrapper()
    const routerPushSpy = vi.spyOn(router, 'push')

    const seePlanButton = wrapper
      .findAll('button')
      .find((btn) => btn.text().includes('See my plan'))

    expect(seePlanButton).toBeTruthy()

    await seePlanButton!.trigger('click')
    await wrapper.vm.$nextTick()

    expect(routerPushSpy).toHaveBeenCalledWith('/journeys')
  })
})
