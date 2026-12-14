import { beforeEach, describe, expect, it, test, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import VerificationMethodSelector, {
  type VerificationInputs,
} from '@/views/VerificationView/VerificationMethodSelector.vue'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { POSTHOG_FEATURE_FLAGS, VERIFICATION_METHOD } from '@/consts'

describe('VerificationMethodSelector', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  const getWrapper = (email = 'testEmail@gmail.com', { phone = '' } = {}) => {
    return mount(VerificationMethodSelector, {
      props: {
        email,
        phone,
        modelValue: { method: VERIFICATION_METHOD.EMAIL, phoneInputInfo: {} },
      },
    })
  }

  it('Should render the phone number input only while the SMS option is selected', async () => {
    const wrapper = getWrapper()
    const emailRadioOption = wrapper.find('[data-testid="email-radio-option"]')
    const smsRadioOption = wrapper.find('[data-testid="sms-radio-option"]')
    const phoneInputSelector = '[data-testid="phone-number-input-container"]'

    // Select Email
    await emailRadioOption.setValue()
    expect(wrapper.find(phoneInputSelector).exists()).toBeFalsy()

    // Then select SMS
    await smsRadioOption.setValue()
    expect(wrapper.find(phoneInputSelector).exists()).toBeTruthy()

    // Back to email
    await emailRadioOption.setValue()
    expect(wrapper.find(phoneInputSelector).exists()).toBeFalsy()
  })

  test('should use the stored phone number if there is one', async () => {
    const wrapper = getWrapper('testEmail@gmail.com', {
      phone: '+18605551234',
    })

    await wrapper.find('[data-testid="sms-radio-option"]').setValue()
    expect(
      wrapper.find('[data-testid="phone-number-input-container"]').exists()
    ).toBeFalsy()
    expect(wrapper.find('label[for="sms-option"]').text()).toContain(
      '+18605551234'
    )
  })

  test('should select SMS when SMS verification is forced', async () => {
    useFeatureFlagsStore().toggleFlags[
      POSTHOG_FEATURE_FLAGS.FORCE_SMS_VERIFICATION
    ] = true
    const wrapper = getWrapper()
    await wrapper.vm.$nextTick()

    expect(
      wrapper.find('[data-testid="fieldset-verification-options"]').exists()
    ).toBeFalsy()
    expect(
      wrapper.emitted<[VerificationInputs]>('update:modelValue')?.at(-1)?.[0]
        .method
    ).toBe(VERIFICATION_METHOD.SMS)
  })
})
