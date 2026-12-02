import FormPhoneInput from '@/components/FormPhoneInput.vue'
import AnalyticsService from '@/services/AnalyticsService'
import { it, describe, expect, vi, beforeEach, afterEach } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'

const MazPhoneNumberInputStub = defineComponent({
  emits: ['blur', 'update', 'update:model-value'],
  setup(_, { emit }) {
    return () =>
      h('div', [
        h('input', {
          'data-testid': 'maz-input',
          onBlur: () => emit('blur'),
          onInput: (e: Event) =>
            emit('update:model-value', (e.target as HTMLInputElement).value),
        }),
        h('button', {
          'data-testid': 'maz-valid',
          onClick: () => emit('update', { isValid: true }),
        }),
        h('button', {
          'data-testid': 'maz-invalid',
          onClick: () => emit('update', { isValid: false }),
        }),
      ])
  },
})

function getWrapper(props = {}) {
  return mount(FormPhoneInput, {
    props: { name: 'phone', modelValue: '+15555550123', ...props },
    global: { stubs: { MazPhoneNumberInput: MazPhoneNumberInputStub } },
  })
}

function error(wrapper: ReturnType<typeof getWrapper>) {
  return wrapper.find('[data-testid="form-phone-input-error"]')
}

describe('FormPhoneInput', () => {
  beforeEach(() => {
    vi.spyOn(AnalyticsService, 'captureEvent').mockResolvedValue()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each([
    ['required and empty', { modelValue: '' }, undefined, 'Required'],
    ['no phone data yet', {}, undefined, 'Please enter a valid phone number'],
    ['invalid number', {}, 'maz-invalid', 'Please enter a valid phone number'],
    ['valid number', {}, 'maz-valid', ''],
    [
      'optional and empty',
      { modelValue: '', isRequired: false },
      undefined,
      '',
    ],
  ])('on blur, %s', async (_n, props, phoneDataButton, message) => {
    const wrapper = getWrapper(props)
    if (phoneDataButton)
      await wrapper.find(`[data-testid="${phoneDataButton}"]`).trigger('click')
    await wrapper.find('[data-testid="maz-input"]').trigger('blur')
    expect(error(wrapper).exists()).toBe(message !== '')
    if (message) expect(error(wrapper).text()).toContain(message)
  })

  it('shows a custom error over validation', () => {
    const wrapper = getWrapper({ customError: 'Taken' })
    expect(error(wrapper).text()).toBe('Taken')
  })

  it('re-validates when the phone data changes after the field was touched', async () => {
    const wrapper = getWrapper()
    await wrapper.find('[data-testid="maz-input"]').trigger('blur')
    expect(error(wrapper).exists()).toBe(true)
    await wrapper.find('[data-testid="maz-valid"]').trigger('click')
    expect(error(wrapper).exists()).toBe(false)
    expect(wrapper.emitted('update')).toEqual([[{ isValid: true }]])
  })

  it('forwards model updates', async () => {
    const wrapper = getWrapper()
    await wrapper.find('[data-testid="maz-input"]').setValue('+1')
    expect(wrapper.emitted('update:modelValue')).toEqual([['+1']])
  })

  it('captures the blur event once, only for a filled field', async () => {
    const filled = getWrapper({ blurEvent: 'EV' })
    await filled.find('[data-testid="maz-input"]').trigger('blur')
    await filled.find('[data-testid="maz-input"]').trigger('blur')
    expect(AnalyticsService.captureEvent).toHaveBeenCalledTimes(1)
    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith('EV')

    vi.mocked(AnalyticsService.captureEvent).mockClear()
    const empty = getWrapper({ blurEvent: 'EV', modelValue: '' })
    await empty.find('[data-testid="maz-input"]').trigger('blur')
    expect(AnalyticsService.captureEvent).not.toHaveBeenCalled()
  })
})
