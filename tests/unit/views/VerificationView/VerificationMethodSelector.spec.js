import { mount } from '@vue/test-utils'
import VerificationMethodSelector from '@/views/VerificationView/VerificationMethodSelector.vue'
import { createStore } from 'vuex'
import store, { storeOptions } from '@/store'
import { VERIFICATION_METHOD } from '@/consts'

describe('VerificationMethodSelector', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  const getWrapper = (
    email = 'testEmail@gmail.com',
    { phone = '', plugin = store } = {}
  ) => {
    return mount(VerificationMethodSelector, {
      global: {
        plugins: [plugin],
      },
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
    await emailRadioOption.setChecked()
    expect(wrapper.find(phoneInputSelector).exists()).toBeFalsy()

    // Then select SMS
    await smsRadioOption.setChecked()
    expect(wrapper.find(phoneInputSelector).exists()).toBeTruthy()

    // Back to email
    await emailRadioOption.setChecked()
    expect(wrapper.find(phoneInputSelector).exists()).toBeFalsy()
  })

  test('should use the stored phone number if there is one', async () => {
    const wrapper = getWrapper('testEmail@gmail.com', {
      phone: '+18605551234',
    })

    await wrapper.find('[data-testid="sms-radio-option"]').setChecked()
    expect(
      wrapper.find('[data-testid="phone-number-input-container"]').exists()
    ).toBeFalsy()
    expect(wrapper.find('label[for="sms-option"]').text()).toContain(
      '+18605551234'
    )
  })

  test('should select SMS when SMS verification is forced', async () => {
    const forcedSmsStore = createStore({
      modules: {
        ...storeOptions.modules,
        featureFlags: {
          ...storeOptions.modules.featureFlags,
          getters: {
            ...storeOptions.modules.featureFlags.getters,
            isForceSmsVerificationEnabled: () => true,
          },
        },
      },
    })
    const wrapper = getWrapper('testEmail@gmail.com', {
      plugin: forcedSmsStore,
    })
    await wrapper.vm.$nextTick()

    expect(
      wrapper.find('[data-testid="fieldset-verification-options"]').exists()
    ).toBeFalsy()
    expect(wrapper.emitted('update:modelValue').at(-1)[0].method).toBe(
      VERIFICATION_METHOD.SMS
    )
  })
})
