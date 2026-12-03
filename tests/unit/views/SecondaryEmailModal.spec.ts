import { beforeEach, describe, expect, test, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import FormEmail from '@/components/FormEmail.vue'
import VerificationForm from '@/components/Verification/VerificationForm.vue'
import AnalyticsService from '@/services/AnalyticsService'
import LoggerService from '@/services/LoggerService'
import NetworkService from '@/services/NetworkService'
import { useUserStore } from '@/stores/user'
import { EVENTS, VERIFICATION_METHOD, VERIFICATION_TYPE } from '@/consts'
import SecondaryEmailModal from '@/views/SecondaryEmailModal.vue'
import {
  networkErrorFromServer,
  networkFailure,
} from '../helpers/network-error'

const EMAIL_FORM = '[data-testid="secondary-email-form"]'
const ERROR = '.alert-danger'

async function submitEmail() {
  const wrapper = mount(SecondaryEmailModal)
  await wrapper.findComponent(FormEmail).setValue('second@example.com')
  await wrapper.get(EMAIL_FORM).trigger('submit')
  await flushPromises()
  return wrapper
}

async function submitCode(wrapper: VueWrapper) {
  await wrapper.get('#verification-code-field').setValue('123456')
  await wrapper.get('[data-testid="verify-code-btn"]').trigger('click')
  await flushPromises()
}

describe('SecondaryEmailModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    setActivePinia(createPinia())
    useUserStore().user = {
      id: 'user-1',
      firstName: 'Ada',
      email: 'ada@example.com',
    }
    vi.spyOn(AnalyticsService, 'captureEvent').mockResolvedValue()
    vi.spyOn(LoggerService, 'noticeError').mockImplementation(() => {})
    vi.spyOn(NetworkService, 'sendVerification').mockResolvedValue(undefined)
  })

  test('sends a proxy email verification code to the secondary email', async () => {
    const wrapper = await submitEmail()

    expect(wrapper.findComponent(VerificationForm).exists()).toBe(true)
    expect(NetworkService.sendVerification).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        userId: 'user-1',
        sendTo: 'second@example.com',
        verificationMethod: VERIFICATION_METHOD.EMAIL,
        verificationType: VERIFICATION_TYPE.EMAIL_FOR_PROXY_EMAIL,
      })
    )
  })

  test('returns to the email step with a generic message when sending fails without a response', async () => {
    vi.mocked(NetworkService.sendVerification).mockRejectedValue(
      networkFailure()
    )

    const wrapper = await submitEmail()

    expect(wrapper.find(EMAIL_FORM).exists()).toBe(true)
    expect(wrapper.findComponent(VerificationForm).exists()).toBe(false)
    expect(wrapper.get(ERROR).text()).toContain('something went wrong')
  })

  test('returns to the email step with the server error when sending is rejected with a 422', async () => {
    vi.mocked(NetworkService.sendVerification).mockRejectedValue(
      networkErrorFromServer(422, { err: 'Too many codes requested' })
    )

    const wrapper = await submitEmail()

    expect(wrapper.find(EMAIL_FORM).exists()).toBe(true)
    expect(wrapper.get(ERROR).text()).toBe('Too many codes requested')
  })

  test('shows an error when the code is not accepted', async () => {
    const confirm = vi
      .spyOn(NetworkService, 'confirmVerification')
      .mockResolvedValue({ success: false })
    const wrapper = await submitEmail()

    await submitCode(wrapper)

    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        verificationCode: '123456',
        verificationType: VERIFICATION_TYPE.EMAIL_FOR_PROXY_EMAIL,
        forSignup: false,
      })
    )
    expect(wrapper.get(ERROR).text()).toContain('most recent verification code')
  })

  test('shows the completed step and emits completed when the code is accepted', async () => {
    vi.spyOn(NetworkService, 'confirmVerification').mockResolvedValue({
      success: true,
    })
    const wrapper = await submitEmail()

    await submitCode(wrapper)

    expect(wrapper.text()).toContain('Your email address has been verified!')
    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
      EVENTS.SECONDARY_EMAIL_VERIFIED
    )
    wrapper.unmount()
    expect(wrapper.emitted('completed')).toEqual([['second@example.com']])
  })

  test('shows the server error when confirming is rejected with a 422', async () => {
    vi.spyOn(NetworkService, 'confirmVerification').mockRejectedValue(
      networkErrorFromServer(422, { err: 'Code expired' })
    )
    const wrapper = await submitEmail()

    await submitCode(wrapper)

    expect(wrapper.get(ERROR).text()).toBe('Code expired')
  })
})
