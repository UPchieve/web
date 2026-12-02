import FormTextArea from '@/components/FormTextArea.vue'
import AnalyticsService from '@/services/AnalyticsService'
import { it, describe, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'

function getWrapper(props = {}) {
  return mount(FormTextArea, {
    props: { name: 'bio', testid: 'form-text-area-field', ...props },
  })
}

describe('FormTextArea', () => {
  beforeEach(() => {
    vi.spyOn(AnalyticsService, 'captureEvent').mockResolvedValue()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each([
    ['required and empty', {}, 'Required'],
    [
      'below the minimum',
      { modelValue: 'a', minLength: 3 },
      'Must be at least 3 characters long',
    ],
    [
      'above the maximum',
      { modelValue: 'abcd', maxLength: 3 },
      'Must be no more than 3 characters',
    ],
    ['optional and empty', { isRequired: false }, ''],
  ])('on blur, %s', async (_n, props, message) => {
    const wrapper = getWrapper(props)
    await wrapper.find('[data-testid="form-text-area-field"]').trigger('blur')
    expect(wrapper.find('[data-testid="form-text-area-error"]').exists()).toBe(
      message !== ''
    )
    if (message)
      expect(wrapper.find('[data-testid="form-text-area-error"]').text()).toBe(
        message
      )
  })

  it('shows a custom error over validation', () => {
    const wrapper = getWrapper({ customError: 'Taken' })
    expect(wrapper.find('[data-testid="form-text-area-error"]').text()).toBe(
      'Taken'
    )
  })

  it('emits the typed value', async () => {
    const wrapper = getWrapper()
    await wrapper.find('[data-testid="form-text-area-field"]').setValue('hello')
    expect(wrapper.emitted('update:modelValue')).toEqual([['hello']])
  })

  it('captures the blur event once with its properties', async () => {
    const wrapper = getWrapper({
      modelValue: 'abc',
      blurEvent: 'EV',
      blurEventProperties: { a: 1 },
    })
    await wrapper.find('[data-testid="form-text-area-field"]').trigger('blur')
    await wrapper.find('[data-testid="form-text-area-field"]').trigger('blur')
    expect(AnalyticsService.captureEvent).toHaveBeenCalledTimes(1)
    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith('EV', { a: 1 })
  })
})
