import { describe, expect, test, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ButtonTemplate from '@/components/ButtonTemplate.vue'
import AnalyticsService from '@/services/AnalyticsService'
import UserService from '@/services/UserService'
import DeactivateAccountModal from '@/views/DeactivateAccountModal.vue'

describe('DeactivateAccountModal', () => {
  test('deactivates the profile, then marks the account inactive and closes', async () => {
    const order: string[] = []
    vi.spyOn(UserService, 'setProfile').mockImplementation(async () => {
      order.push('setProfile')
    })
    vi.spyOn(AnalyticsService, 'captureEvent').mockImplementation(async () => {
      order.push('captureEvent')
    })
    const setIsAccountActive = vi.fn(() => order.push('setIsAccountActive'))
    const closeModal = vi.fn(() => order.push('closeModal'))
    const wrapper = mount(DeactivateAccountModal, {
      props: { closeModal, setIsAccountActive },
    })

    const deactivate = wrapper
      .findAllComponents(ButtonTemplate)
      .find((b) => b.text() === 'Deactivate')
    await deactivate?.trigger('click')
    await flushPromises()

    expect(UserService.setProfile).toHaveBeenCalledWith({ isDeactivated: true })
    expect(setIsAccountActive).toHaveBeenCalledWith(false)
    expect(order).toEqual([
      'setProfile',
      'captureEvent',
      'setIsAccountActive',
      'closeModal',
    ])
  })
})
