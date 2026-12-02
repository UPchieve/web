import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import WebNotificationsModal from '@/components/WebNotificationsModal.vue'
import { useUserStore } from '@/stores/user'
import AnalyticsService from '@/services/AnalyticsService'

function mountModal(userType: string, withHandler = true) {
  setActivePinia(createPinia())
  useUserStore().user = { userType }
  const closeModal = vi.fn()
  const handleNotificationButton = vi.fn()
  const wrapper = mount(WebNotificationsModal, {
    props: {
      closeModal,
      ...(withHandler ? { handleNotificationButton } : {}),
    },
  })
  return { wrapper, closeModal, handleNotificationButton }
}

describe('WebNotificationsModal', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.spyOn(AnalyticsService, 'captureEvent').mockResolvedValue(
      undefined as never
    )
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it.each([
    ['volunteer', 'Turn on browser notifications?'],
    ['student', 'Want us to let you know when your tutor joins?'],
  ])('shows the %s heading', (userType, heading) => {
    vi.stubGlobal('Notification', { permission: 'default' })
    const { wrapper } = mountModal(userType)

    expect(wrapper.find('[data-testid="web-notifications-title"]').text()).toBe(
      heading
    )
  })

  it.each(['granted', 'denied'])(
    'stores a %s choice, then notifies the parent and closes',
    async (result) => {
      vi.stubGlobal('Notification', {
        permission: 'default',
        requestPermission: vi.fn().mockResolvedValue(result),
      })
      const { wrapper, closeModal, handleNotificationButton } =
        mountModal('student')

      await wrapper
        .find('[data-testid="web-notifications-yes"]')
        .trigger('click')
      await vi.waitFor(() => expect(closeModal).toHaveBeenCalledOnce())

      expect(localStorage.getItem('notification-permission')).toBe(result)
      expect(handleNotificationButton).toHaveBeenCalledOnce()
    }
  )

  it('skips the prompt when permission was already decided', async () => {
    const requestPermission = vi.fn()
    vi.stubGlobal('Notification', { permission: 'denied', requestPermission })
    const { wrapper, closeModal } = mountModal('student', false)

    await wrapper.find('[data-testid="web-notifications-yes"]').trigger('click')
    await vi.waitFor(() => expect(closeModal).toHaveBeenCalledOnce())

    expect(requestPermission).not.toHaveBeenCalled()
    expect(localStorage.getItem('notification-permission')).toBeNull()
  })

  it('closes without asking when "No, thanks" is clicked', async () => {
    vi.stubGlobal('Notification', { permission: 'default' })
    const { wrapper, closeModal } = mountModal('student')

    await wrapper
      .find('[data-testid="close-notification-modal"]')
      .trigger('click')

    expect(closeModal).toHaveBeenCalledOnce()
  })
})
