import { describe, it, expect, vi, beforeEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import AttentionBoxes from '@/components/AttentionBoxes.vue'
import {
  useNotificationsStore,
  type Notification,
} from '@/stores/notifications'

vi.mock('@/services/AnalyticsService')

beforeEach(() => {
  vi.clearAllMocks()
  setActivePinia(createPinia())
})

function mountBoxes() {
  return mount(AttentionBoxes)
}

function addNotification(overrides: Partial<Notification> = {}) {
  useNotificationsStore().add({ id: 1, title: 'Algebra 1', ...overrides })
}

describe('AttentionBoxes', () => {
  it('does not dim the screen for regular notifications', () => {
    addNotification()

    expect(mountBoxes().find('.backdrop').exists()).toBe(false)
  })

  it('treats clicking outside a modal that opts in as the secondary CTA', async () => {
    const action = vi.fn()
    addNotification()
    useNotificationsStore().add(
      {
        id: 2,
        title: 'Trigonometry',
        modal: true,
        dismissOnBackdropClick: true,
        secondaryCta: { text: 'Pass', action },
      },
      true
    )
    const wrapper = mountBoxes()

    await wrapper.find('.backdrop').trigger('click')
    await flushPromises()

    expect(action).toHaveBeenCalledTimes(1)
    expect(useNotificationsStore().notifications.map(({ id }) => id)).toEqual([
      1,
    ])
  })

  it('disables both buttons while an action is running, then closes', async () => {
    let finish!: () => void
    const action = vi.fn(
      () => new Promise<void>((resolve) => (finish = resolve))
    )
    addNotification({
      cta: { text: 'Join', action },
      secondaryCta: { text: 'Pass', action: vi.fn() },
    })
    const wrapper = mountBoxes()

    await wrapper.find('.cta-action').trigger('click')

    expect(wrapper.find('.cta-action').attributes('disabled')).toBeDefined()
    expect(
      wrapper.find('.cta-secondary-action').attributes('disabled')
    ).toBeDefined()
    expect(useNotificationsStore().notifications).toHaveLength(1)

    finish()
    await flushPromises()

    expect(useNotificationsStore().notifications).toHaveLength(0)
  })
})
