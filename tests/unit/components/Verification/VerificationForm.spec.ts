import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { useUserStore } from '@/stores/user'
import AuthService from '@/services/AuthService'
import AnalyticsService from '@/services/AnalyticsService'
import LoggerService from '@/services/LoggerService'
import { EVENTS, VERIFICATION_METHOD, VERIFICATION_TYPE } from '@/consts'
import VerificationForm, {
  RESEND_CODE_COOLDOWN_SECONDS,
} from '@/components/Verification/VerificationForm.vue'
import Loader from '@/components/Loader.vue'
import { networkErrorFromServer } from '../../helpers/network-error'

const userFields = { userId: 'user-id', firstName: 'Test' }
const target = {
  sendTo: '+18605559999',
  verificationMethod: VERIFICATION_METHOD.SMS,
}
const emailTarget = {
  sendTo: 'testEmail@gmail.com',
  verificationMethod: VERIFICATION_METHOD.EMAIL,
}

describe('VerificationForm', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(AuthService, 'initiateVerification').mockResolvedValue(undefined)
    vi.spyOn(AuthService, 'confirmVerification').mockResolvedValue({
      success: true,
    })
    vi.spyOn(AnalyticsService, 'captureEvent').mockResolvedValue(undefined)
    vi.spyOn(LoggerService, 'noticeError').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const submitCode = async (wrapper: VueWrapper, code = '123456') => {
    await wrapper.find('#verification-code-field').setValue(code)
    await wrapper.find('[data-testid="verify-code-btn"]').trigger('click')
    await flushPromises()
  }

  const waitForResendCooldown = () =>
    vi.advanceTimersByTimeAsync(RESEND_CODE_COOLDOWN_SECONDS * 1000)

  const getWrapper = ({
    props = {},
  }: { props?: Record<string, unknown> } = {}) => {
    useUserStore().setUser({
      id: userFields.userId,
      firstName: userFields.firstName,
      email: 'testEmail@gmail.com',
      phone: null,
    })
    return mount(VerificationForm, {
      props: { target, onVerified: vi.fn(), ...props },
    })
  }

  describe('sending the code', () => {
    test('should send the code on mount', async () => {
      const wrapper = getWrapper()
      await flushPromises()

      expect(AuthService.initiateVerification).toHaveBeenCalledWith({
        ...target,
        ...userFields,
      })
      expect(wrapper.find('.verification-send-to').text()).toBe(target.sendTo)
    })

    test('should hide the code form and alert parent component when the first code cannot be sent', async () => {
      vi.mocked(AuthService.initiateVerification).mockRejectedValue(
        networkErrorFromServer(422, { err: 'Invalid number' })
      )
      const wrapper = getWrapper()
      await flushPromises()

      expect(wrapper.find('.alert').text()).toBe('Invalid number')
      expect(wrapper.find('#verification-code-field').exists()).toBe(false)
      expect(wrapper.find('[data-testid="verify-code-btn"]').exists()).toBe(
        false
      )
      expect(wrapper.emitted('send-failed')).toEqual([['Invalid number']])
    })

    test('should send the code again when resending', async () => {
      vi.useFakeTimers()
      const wrapper = getWrapper()
      await flushPromises()
      await waitForResendCooldown()

      await wrapper.find('#resend-btn').trigger('click')
      await flushPromises()

      expect(AuthService.initiateVerification).toHaveBeenCalledTimes(2)
      expect(AuthService.initiateVerification).toHaveBeenLastCalledWith({
        ...target,
        ...userFields,
      })
      expect(AnalyticsService.captureEvent).toHaveBeenNthCalledWith(
        1,
        EVENTS.VERIFICATION_CODE_SENT,
        { verificationMethod: VERIFICATION_METHOD.SMS }
      )
      expect(AnalyticsService.captureEvent).toHaveBeenNthCalledWith(
        2,
        EVENTS.VERIFICATION_CODE_RESENT,
        { verificationMethod: VERIFICATION_METHOD.SMS }
      )
    })

    test('should keep the code form when a resend fails', async () => {
      vi.useFakeTimers()
      const wrapper = getWrapper()
      await flushPromises()
      await waitForResendCooldown()

      vi.mocked(AuthService.initiateVerification).mockRejectedValueOnce(
        networkErrorFromServer(422, { err: 'Too many requests' })
      )
      await wrapper.find('#resend-btn').trigger('click')
      await flushPromises()

      expect(wrapper.find('.alert').text()).toBe('Too many requests')
      expect(wrapper.find('#verification-code-field').exists()).toBe(true)
      expect(wrapper.find('[data-testid="verify-code-btn"]').exists()).toBe(
        true
      )
      expect(wrapper.find('#resend-btn').attributes('disabled')).toBeDefined()
      expect(wrapper.find('#resend-btn').text()).toBe(
        `Resend code in ${RESEND_CODE_COOLDOWN_SECONDS}s`
      )
      expect(wrapper.emitted('send-failed')).toBeUndefined()
      expect(AnalyticsService.captureEvent).not.toHaveBeenCalledWith(
        EVENTS.VERIFICATION_CODE_RESENT,
        expect.anything()
      )
    })

    test('should clear the previous error once a resend succeeds', async () => {
      vi.useFakeTimers()
      const wrapper = getWrapper()
      await flushPromises()
      await waitForResendCooldown()

      vi.mocked(AuthService.initiateVerification).mockRejectedValueOnce(
        networkErrorFromServer(422, { err: 'Too many requests' })
      )
      await wrapper.find('#resend-btn').trigger('click')
      await flushPromises()
      await waitForResendCooldown()
      await wrapper.find('#resend-btn').trigger('click')
      await flushPromises()

      expect(wrapper.find('.alert').exists()).toBe(false)
      expect(AnalyticsService.captureEvent).toHaveBeenLastCalledWith(
        EVENTS.VERIFICATION_CODE_RESENT,
        { verificationMethod: VERIFICATION_METHOD.SMS }
      )
    })
  })

  describe('confirming the code', () => {
    test('should call onVerified once the code is confirmed', async () => {
      const onVerified = vi.fn()
      const wrapper = getWrapper({ props: { onVerified } })
      await flushPromises()

      await submitCode(wrapper)

      expect(AuthService.confirmVerification).toHaveBeenCalledWith({
        verificationCode: '123456',
        ...target,
        forSignup: false,
        userId: userFields.userId,
      })
      expect(onVerified).toHaveBeenCalledExactlyOnceWith({
        method: VERIFICATION_METHOD.SMS,
        sendTo: target.sendTo,
      })
      expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
        EVENTS.VERIFICATION_CODE_CONFIRMED,
        { verificationMethod: VERIFICATION_METHOD.SMS }
      )
      expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
        EVENTS.PHONE_NUMBER_VERIFIED
      )
      expect(AnalyticsService.captureEvent).not.toHaveBeenCalledWith(
        EVENTS.EMAIL_VERIFIED
      )
    })

    test.each(['resolve', 'reject'])(
      'should stay submitting until onVerified settles (%s)',
      async (outcome) => {
        let resolveVerified!: () => void
        let rejectVerified!: (err: Error) => void
        const verified = new Promise<void>((resolve, reject) => {
          resolveVerified = resolve
          rejectVerified = reject
        })
        const onVerified = vi.fn(() => verified)
        const wrapper = getWrapper({ props: { onVerified } })
        await flushPromises()

        await submitCode(wrapper)

        expect(onVerified).toHaveBeenCalledOnce()
        expect(wrapper.findComponent(Loader).exists()).toBe(true)

        if (outcome === 'resolve') {
          resolveVerified()
        } else {
          rejectVerified(new Error('Unable to save user'))
        }
        await flushPromises()

        expect(wrapper.findComponent(Loader).exists()).toBe(false)
        expect(AuthService.confirmVerification).toHaveBeenCalledOnce()
      }
    )

    test('should let the user retry when the server rejects the code', async () => {
      vi.mocked(AuthService.confirmVerification).mockResolvedValue({
        success: false,
      })
      const onVerified = vi.fn()
      const wrapper = getWrapper({ props: { onVerified } })
      await flushPromises()

      await submitCode(wrapper)

      expect(onVerified).not.toHaveBeenCalled()
      expect(wrapper.find('.alert').text()).toBe(
        'Please enter the most recent verification code that was sent to you'
      )
      expect(
        wrapper.find('[data-testid="verify-code-btn"]').attributes('disabled')
      ).toBeUndefined()
      expect(AnalyticsService.captureEvent).not.toHaveBeenCalledWith(
        EVENTS.VERIFICATION_CODE_CONFIRMED,
        expect.anything()
      )
    })

    test('should pass verificationType and forSignup through to the requests', async () => {
      const signupTarget = {
        ...emailTarget,
        verificationType: VERIFICATION_TYPE.EMAIL_FOR_SIGNUP,
      }
      const wrapper = getWrapper({
        props: { target: signupTarget, forSignup: true },
      })
      await flushPromises()

      await submitCode(wrapper)

      expect(AuthService.initiateVerification).toHaveBeenCalledWith({
        ...signupTarget,
        ...userFields,
      })
      expect(AuthService.confirmVerification).toHaveBeenCalledWith({
        ...signupTarget,
        verificationCode: '123456',
        forSignup: true,
        userId: userFields.userId,
      })
    })
  })

  describe('resend code', () => {
    test('should not allow resending the code until the cooldown has passed', async () => {
      vi.useFakeTimers()
      const wrapper = getWrapper({
        props: {
          target: {
            sendTo: 'test@email.com',
            verificationMethod: VERIFICATION_METHOD.EMAIL,
          },
        },
      })
      await flushPromises()
      expect(AuthService.initiateVerification).toHaveBeenCalledTimes(1)

      const resendButton = wrapper.find('#resend-btn')
      expect(resendButton.attributes('disabled')).toBeDefined()
      expect(resendButton.text()).toBe(
        `Resend code in ${RESEND_CODE_COOLDOWN_SECONDS}s`
      )

      await resendButton.trigger('click')
      expect(AuthService.initiateVerification).toHaveBeenCalledTimes(1)

      await vi.advanceTimersByTimeAsync(RESEND_CODE_COOLDOWN_SECONDS * 1000)
      expect(resendButton.attributes('disabled')).toBeUndefined()
      expect(resendButton.text()).toBe('Resend code')

      await resendButton.trigger('click')
      await flushPromises()
      expect(AuthService.initiateVerification).toHaveBeenCalledTimes(2)
      expect(wrapper.find('#resend-btn').attributes('disabled')).toBeDefined()
    })
  })

  describe('request errors', () => {
    const failures = [
      {
        name: 'shows the server err without logging a 422',
        status: 422,
        body: { err: 'Code expired' },
        shown: 'Code expired',
        logged: [],
      },
      {
        name: 'logs a 500 and shows the fallback',
        status: 500,
        body: { message: 'boom' },
        shown: 'something went wrong',
        logged: [
          [expect.objectContaining({ status: 500 }), { message: 'boom' }],
        ],
      },
    ]

    test.each(failures)(
      'send code $name',
      async ({ status, body, shown, logged }) => {
        vi.mocked(AuthService.initiateVerification).mockRejectedValue(
          networkErrorFromServer(status, body)
        )
        const wrapper = getWrapper()
        await flushPromises()

        expect(wrapper.text().toLowerCase()).toContain(shown.toLowerCase())
        expect(vi.mocked(LoggerService.noticeError).mock.calls).toEqual(logged)
      }
    )

    test.each(failures)(
      'confirm code $name',
      async ({ status, body, shown, logged }) => {
        vi.mocked(AuthService.confirmVerification).mockRejectedValue(
          networkErrorFromServer(status, body)
        )
        const onVerified = vi.fn()
        const wrapper = getWrapper({ props: { onVerified } })
        await flushPromises()

        await submitCode(wrapper)

        expect(wrapper.text().toLowerCase()).toContain(shown.toLowerCase())
        expect(vi.mocked(LoggerService.noticeError).mock.calls).toEqual(logged)
        expect(onVerified).not.toHaveBeenCalled()
      }
    )
  })
})
