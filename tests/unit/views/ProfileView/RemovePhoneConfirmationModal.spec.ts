import { mount, flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import RemovePhoneConfirmationModal from '@/views/ProfileView/RemovePhoneConfirmationModal.vue'
import NetworkService from '@/services/NetworkService'
import { useUserStore } from '@/stores/user'
import { useAppStore } from '@/stores/app'
import { networkErrorFromServer } from '../../helpers/network-error'

describe('RemovePhoneConfirmationModal', () => {
  let defaultUserState: Record<string, unknown>
  const mockCancel = vi.fn()
  const mockAccept = vi.fn()

  const getWrapper = (mobileMode = false, userType = 'student') => {
    useAppStore().mobileMode = mobileMode
    useUserStore().setUser({ ...defaultUserState, userType })
    return mount(RemovePhoneConfirmationModal, {
      props: {
        onCancel: mockCancel,
        onAccept: mockAccept,
      },
    })
  }

  beforeEach(() => {
    mockCancel.mockReset()
    mockAccept.mockReset()
    defaultUserState = {
      email: 'testUserEmail123@test.com',
      phone: '+18181234567',
      phoneVerified: true,
      smsConsent: true,
      id: '123456',
    }
  })

  it('Should call the NetworkService when the user clicks to confirm action, and calls props.onAccept', async () => {
    vi.spyOn(NetworkService, 'deletePhone').mockResolvedValue(undefined)
    const wrapper = getWrapper()
    await wrapper
      .find('[data-testid="remove-phone-accept-btn"]')
      .trigger('click')
    await flushPromises()

    expect(NetworkService.deletePhone).toHaveBeenCalledTimes(1)
    expect(NetworkService.deletePhone).toHaveReturned()
    expect(mockCancel).not.toHaveBeenCalled()
    expect(mockAccept).toHaveBeenCalled()
    expect(useUserStore().user).toMatchObject({
      phone: null,
      phoneVerified: false,
    })
  })

  it('Should not call the NetworkService if the user clicks to cancel, and calls props.onCancel', async () => {
    vi.spyOn(NetworkService, 'deletePhone').mockResolvedValue(undefined)
    const wrapper = getWrapper()
    await wrapper
      .find('[data-testid="remove-phone-cancel-btn"]')
      .trigger('click')
    expect(NetworkService.deletePhone).not.toHaveBeenCalled()
    expect(mockAccept).not.toHaveBeenCalled()
    expect(mockCancel).toHaveBeenCalled()
  })

  it.each([
    [422, { err: 'Test error message' }, 'Test error message'],
    [500, {}, 'Something went wrong. Please try again'],
  ])(
    'Should render the error message when deleting fails with %s',
    async (status, body, expected) => {
      vi.spyOn(NetworkService, 'deletePhone').mockRejectedValue(
        networkErrorFromServer(status, body)
      )
      const wrapper = getWrapper()
      await wrapper
        .find('[data-testid="remove-phone-accept-btn"]')
        .trigger('click')
      await flushPromises()

      expect(NetworkService.deletePhone).toHaveBeenCalledTimes(1)
      expect(mockCancel).not.toHaveBeenCalled()
      expect(mockAccept).not.toHaveBeenCalled()
      const shown = wrapper.find('[data-testid="remove-phone-error"]').text()
      expect(shown).toContain(expected)
    }
  )

  it.each([
    [
      'volunteer',
      'Without a phone number you will no longer receive text notifications during your availability time.',
    ],
    ['student', 'Your phone number will be removed from your account.'],
  ])(
    'Should render the correct text depending on if the user is a student or volunteer (userType=%s)',
    async (userType, expectedCopy) => {
      const wrapper = getWrapper(false, userType)
      expect(
        wrapper.find('[data-testid="confirmation-message"]').text()
      ).toEqual(expectedCopy)
    }
  )
})
