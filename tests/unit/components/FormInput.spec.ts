import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import FormInput from '@/components/FormInput.vue'
import AnalyticsService from '@/services/AnalyticsService'

vi.mock('@/services/AnalyticsService', () => ({
  default: { captureEvent: vi.fn() },
}))
const mockedAnalytics = vi.mocked(AnalyticsService)

function mountInput(props: Record<string, unknown> = {}) {
  return mount(FormInput, {
    props: {
      name: 'field',
      label: 'Field',
      testid: 'form-input-field',
      ...props,
    },
  })
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('FormInput', () => {
  it.each([
    ['required', {}, 'Required'],
    [
      'min length',
      { modelValue: 'ab', minLength: 5 },
      'Must be at least 5 characters long',
    ],
    [
      'max length',
      { modelValue: 'abcd', maxLength: 2 },
      'Must be no more than 2 characters',
    ],
    [
      'min value',
      { type: 'number', modelValue: '2', minValue: 5 },
      'Must be 5 or greater',
    ],
    [
      'max value',
      { type: 'number', modelValue: '9', maxValue: 5 },
      'Must be 5 or smaller',
    ],
  ])('shows the %s error after blur', async (_name, props, message) => {
    const wrapper = mountInput(props)
    expect(wrapper.find('[data-testid="text-field-error"]').exists()).toBe(
      false
    )
    await wrapper.find('[data-testid="form-input-field"]').trigger('blur')
    expect(wrapper.find('[data-testid="text-field-error"]').text()).toBe(
      message
    )
  })

  it('shows a custom error before any blur', () => {
    const wrapper = mountInput({ customError: 'Taken' })
    expect(wrapper.find('[data-testid="text-field-error"]').text()).toBe(
      'Taken'
    )
  })

  it('shows and touches a page-level validation instead of its own rules', async () => {
    const validation = {
      $errors: [{ $message: 'a' }, { $message: 'b' }],
      $touch: vi.fn(),
    }
    const wrapper = mountInput({ validation })
    expect(wrapper.find('[data-testid="text-field-error"]').text()).toBe('a, b')
    await wrapper.find('[data-testid="form-input-field"]').trigger('blur')
    expect(validation.$touch).toHaveBeenCalledOnce()
  })

  it('emits the typed value as a string', async () => {
    const wrapper = mountInput({ type: 'number' })
    await wrapper.find('[data-testid="form-input-field"]').setValue('42')
    expect(wrapper.emitted('update:modelValue')).toEqual([['42']])
  })

  it('captures the blur event once, only after text is entered', async () => {
    const props = { blurEvent: 'Blurred', blurEventProperties: { step: 1 } }
    const empty = mountInput(props)
    await empty.find('[data-testid="form-input-field"]').trigger('blur')
    expect(mockedAnalytics.captureEvent).not.toHaveBeenCalled()

    const filled = mountInput({ ...props, modelValue: 'text' })
    await filled.find('[data-testid="form-input-field"]').trigger('blur')
    await filled.find('[data-testid="form-input-field"]').trigger('blur')
    expect(mockedAnalytics.captureEvent).toHaveBeenCalledOnce()
    expect(mockedAnalytics.captureEvent).toHaveBeenCalledWith('Blurred', {
      step: 1,
    })
  })
})
