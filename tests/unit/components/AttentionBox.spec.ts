import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import AttentionBox from '@/components/AttentionBox.vue'
import LargeButton from '@/components/LargeButton.vue'
import ButtonTemplate from '@/components/ButtonTemplate.vue'
import AnalyticsService from '@/services/AnalyticsService'
import LoggerService from '@/services/LoggerService'
import { EVENTS } from '@/consts'
import {
  useNotificationsStore,
  type Notification,
} from '@/stores/notifications'

vi.mock('@/services/AnalyticsService')
vi.mock('@/services/LoggerService')

const cta = () => ({ text: 'Join', action: vi.fn() })

function mountBox(overrides: Partial<Notification> = {}) {
  const notification: Notification = {
    id: 'n1',
    title: 'Algebra 1',
    ...overrides,
  }
  useNotificationsStore().add(notification)
  const wrapper = mount(AttentionBox, { props: { notification } })
  return { wrapper, notification, store: useNotificationsStore() }
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

describe('AttentionBox', () => {
  it('runs the primary action and removes itself, leaving the join report to the action', async () => {
    const primary = cta()
    const { wrapper, store } = mountBox({ cta: primary })

    await wrapper.getComponent(ButtonTemplate).trigger('click')

    expect(primary.action).toHaveBeenCalledTimes(1)
    expect(AnalyticsService.captureEvent).not.toHaveBeenCalledWith(
      EVENTS.VOLUNTEER_JOINED_SESSION_FROM_NOTIFICATION
    )
    expect(store.notifications).toHaveLength(0)
  })

  it('runs the secondary action and removes itself, leaving the dismissal report to the action', async () => {
    const action = vi.fn()
    const { wrapper, store } = mountBox({
      secondaryCta: { text: 'Pass', action },
    })

    await wrapper.getComponent(ButtonTemplate).trigger('click')

    expect(action).toHaveBeenCalledTimes(1)
    expect(AnalyticsService.captureEvent).not.toHaveBeenCalledWith(
      EVENTS.VOLUNTEER_DISMISSED_NOTIFICATION
    )
    expect(store.notifications).toHaveLength(0)
  })

  it('logs the error and stays open when an action fails', async () => {
    const error = new Error('network down')
    const { wrapper, store } = mountBox({
      cta: { text: 'Join', action: vi.fn().mockRejectedValue(error) },
    })

    await wrapper.getComponent(ButtonTemplate).trigger('click')
    await flushPromises()

    expect(LoggerService.noticeError).toHaveBeenCalledWith(error)
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    expect(store.notifications).toHaveLength(1)
  })

  it('removes itself on the secondary button when it has no action', async () => {
    const { wrapper, store } = mountBox({
      secondaryCta: { text: 'Pass' },
    })

    await expect(
      wrapper.getComponent(ButtonTemplate).trigger('click')
    ).resolves.not.toThrow()

    expect(store.notifications).toHaveLength(0)
  })

  it.each([
    [undefined, 3000],
    [8000, 8000],
  ])('expires after the duration (%s)', (duration, expiresAfterMs) => {
    const onExpire = vi.fn()
    const { store } = mountBox({ duration, onExpire })

    vi.advanceTimersByTime(expiresAfterMs - 1)
    expect(store.notifications).toHaveLength(1)

    vi.advanceTimersByTime(1)
    expect(onExpire).toHaveBeenCalledTimes(1)
    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
      EVENTS.NOTIFICATION_AUTO_CLOSED_AFTER_DURATION_REACHED
    )
    expect(store.notifications).toHaveLength(0)
  })

  it('counts down the seconds left on the secondary button', async () => {
    const { wrapper } = mountBox({
      countdown: true,
      duration: 10000,
      secondaryCta: { text: 'Pass' },
    })
    const countdown = () => wrapper.getComponent(LargeButton).text()

    expect(countdown()).toBe('Pass 10s')

    await vi.advanceTimersByTimeAsync(4000)

    expect(countdown()).toBe('Pass 6s')
  })

  it('does not run the expiry timers after unmount', () => {
    const onExpire = vi.fn()
    const { wrapper, store } = mountBox({ onExpire })

    wrapper.unmount()
    vi.advanceTimersByTime(5000)

    expect(onExpire).not.toHaveBeenCalled()
    expect(store.notifications).toHaveLength(1)
  })
})
