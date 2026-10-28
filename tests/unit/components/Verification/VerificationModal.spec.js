import { flushPromises, mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import { storeOptions } from '@/store'
import VerificationModal from '@/components/Verification/VerificationModal.vue'
import AuthService from '@/services/AuthService'
import { VERIFICATION_METHOD } from '@/consts'
import { RESEND_CODE_COOLDOWN_SECONDS } from '@/components/Verification/VerificationForm.vue'
import { vi } from 'vitest'

describe('VerificationModal', () => {
  let DEFAULT_PROPS

  beforeEach(() => {
    vi.resetAllMocks()
    DEFAULT_PROPS = {
      phoneOrEmailToVerify: '+18180000001',
      verificationMethod: VERIFICATION_METHOD.SMS,
      closeModal: () => {},
    }
  })

  const getWrapper = (user = {}, props = DEFAULT_PROPS) => {
    const store = createStore({
      modules: {
        ...storeOptions.modules,
        user: {
          ...storeOptions.modules.user,
          state: {
            user,
          },
        },
      },
    })
    return mount(VerificationModal, {
      global: { plugins: [store] },
      props: props,
    })
  }

  describe('Verify Phone Number', () => {
    it('Should disable this button while the textbox has an invalid code input', async () => {
      AuthService.initiateVerification = vi.fn().mockResolvedValue({})
      const wrapper = getWrapper()
      await flushPromises()
      const verifyButton = wrapper.find('[data-testid="verify-code-btn"]')
      const codeInput = wrapper.find('#verification-code-field')

      // Disabled while no input
      expect(verifyButton.attributes('disabled')).toBeDefined()

      // Disabled while < 6 digits
      codeInput.setValue('12345')
      await wrapper.vm.$nextTick()
      expect(verifyButton.attributes('disabled')).toBeDefined()

      // Enabled when 6 digits
      codeInput.setValue('123456')
      await wrapper.vm.$nextTick()
      expect(verifyButton.attributes('disabled')).toBeUndefined()
    })

    it('Should call the AuthService when the verify phone number button is clicked', async () => {
      AuthService.initiateVerification = vi.fn().mockResolvedValue({})
      const wrapper = getWrapper()
      await flushPromises()
      const verifyButton = wrapper.find('[data-testid="verify-code-btn"]')
      expect(verifyButton.isVisible()).toBeTruthy()

      AuthService.confirmVerification = vi.fn().mockResolvedValue(true)

      // Input code to enable button
      const codeInput = wrapper.find('#verification-code-field')
      codeInput.setValue('123456')
      await wrapper.vm.$nextTick()
      // Click the button
      verifyButton.trigger('click')
      await wrapper.vm.$nextTick()
      expect(AuthService.confirmVerification).toHaveBeenCalled()
      await wrapper.vm.$nextTick()
    })
  })

  describe('Resend Code', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    it('Should call the AuthService when the Resend Code button is clicked after the cooldown', async () => {
      vi.useFakeTimers()
      AuthService.initiateVerification = vi.fn().mockResolvedValue({})
      const wrapper = getWrapper()
      await flushPromises()
      expect(AuthService.initiateVerification).toHaveBeenCalledTimes(1)

      await vi.advanceTimersByTimeAsync(RESEND_CODE_COOLDOWN_SECONDS * 1000)
      await wrapper.find('#resend-btn').trigger('click')
      await flushPromises()
      expect(AuthService.initiateVerification).toHaveBeenCalledTimes(2)
    })
  })

  describe('Verified', () => {
    it('should update the user once the code is confirmed', async () => {
      AuthService.initiateVerification = vi.fn().mockResolvedValue({})
      AuthService.confirmVerification = vi
        .fn()
        .mockResolvedValue({ data: { success: true } })
      const wrapper = getWrapper({ phone: DEFAULT_PROPS.phoneOrEmailToVerify })
      await flushPromises()

      await wrapper.find('#verification-code-field').setValue('123456')
      await wrapper.find('[data-testid="verify-code-btn"]').trigger('click')
      await flushPromises()

      expect(wrapper.vm.$store.state.user.user).toMatchObject({
        phone: DEFAULT_PROPS.phoneOrEmailToVerify,
        phoneVerified: true,
      })
      expect(wrapper.text()).toContain('Your phone number has been verified!')
    })
  })

  describe('Cancel', () => {
    it('Should close the modal when the Cancel button is clicked', async () => {
      const closeModalFn = vi.fn()
      const wrapper = getWrapper(
        {},
        {
          ...DEFAULT_PROPS,
          closeModal: closeModalFn,
        }
      )
      const cancelBtn = wrapper.find('#cancel-btn')

      expect(cancelBtn.isVisible()).toBeTruthy()

      cancelBtn.trigger('click')
      await wrapper.vm.$nextTick()

      expect(closeModalFn).toHaveBeenCalled()
    })
  })

  /* When the user is verifying an unsaved phone number,
   * the modal should render extra text. This text should not appear if
   * the user is verifying an existing number.
   */
  describe('New phone number', () => {
    it('Should render extra text when the phone number to verify is a new phone number', async () => {
      const wrapper = getWrapper(
        {
          phone: '+18607778888',
        },
        {
          ...DEFAULT_PROPS,
          phoneOrEmailToVerify: '+18180000001',
        }
      )
      const numberToVerifyWrapper = wrapper.find('.verification-send-to')
      expect(numberToVerifyWrapper.exists()).toBeTruthy()
      expect(numberToVerifyWrapper.text()).toContain('+18180000001')

      expect(
        wrapper
          .find('[data-testid="phone-or-email-changed-message"]')
          .isVisible()
      ).toBeTruthy()
    })

    it('Should NOT render extra text about changing the current number when we are verifying the existing number', async () => {
      const phone = '+18601112222'
      const wrapper = getWrapper(
        {
          phone,
        },
        {
          ...DEFAULT_PROPS,
          phoneOrEmailToVerify: phone,
        }
      )
      expect(
        wrapper.find('[data-testid="phone-or-email-changed-message"]').exists()
      ).toBeFalsy()
    })

    it.each([
      [
        {
          phoneOrEmailToVerify: 'myTestEmail@gmail.com',
          verificationMethod: VERIFICATION_METHOD.EMAIL,
        },
        {
          sendTo: 'myTestEmail@gmail.com',
          verificationMethod: VERIFICATION_METHOD.EMAIL,
        },
        'email',
      ],
      [
        {
          phoneOrEmailToVerify: '+18607776654',
          verificationMethod: VERIFICATION_METHOD.SMS,
        },
        { sendTo: '+18607776654', verificationMethod: VERIFICATION_METHOD.SMS },
        'phone number',
      ],
    ])(
      'Should render the correct text based on the verification method and supply the correct API request payload',
      async (props, expectedPartialReq, renderedText) => {
        AuthService.initiateVerification = vi.fn()
        const wrapper = getWrapper(
          {
            email: 'myTestEmail@gmail.com',
            phone: '+18607776654',
          },
          { ...DEFAULT_PROPS, ...props }
        )
        // Renders:
        expect(
          wrapper.find('[data-testid="verify-code-btn"]').text()
        ).toContain(renderedText)
        expect(wrapper.find('.verification-send-to').text()).toContain(
          props.phoneOrEmailToVerify
        )

        // Sends:
        expect(AuthService.initiateVerification).toHaveBeenCalledWith(
          expect.objectContaining(expectedPartialReq)
        )
      }
    )
  })
})
