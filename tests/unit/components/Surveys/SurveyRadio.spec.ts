import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import SurveyRadio from '@/components/Surveys/SurveyRadio.vue'

function mountRadio(props = {}) {
  return mount(SurveyRadio, {
    attachTo: document.body,
    props: {
      id: '1_2',
      radioValue: 2,
      name: 1,
      checked: false,
      label: 'Option',
      questionId: 1,
      responseId: 2,
      ...props,
    },
  })
}

describe('SurveyRadio', () => {
  enableAutoUnmount(afterEach)

  it('emits the question and response ids when selected', async () => {
    const wrapper = mountRadio()

    await wrapper.get('input[type="radio"]').trigger('input')

    expect(wrapper.emitted('survey-radio-input')).toEqual([[1, 2, '']])
  })

  it('shows an open response only for the Other choice', () => {
    expect(mountRadio().find('input[type="text"]').exists()).toBe(false)
    expect(
      mountRadio({ label: 'Other' }).find('input[type="text"]').exists()
    ).toBe(true)
  })

  it('emits the typed text from the open response', async () => {
    const wrapper = mountRadio({
      label: 'Other',
      isOpenResponseDisabled: false,
    })

    await wrapper.get('input[type="text"]').setValue('hello')

    expect(wrapper.emitted('survey-radio-input')).toEqual([[1, 2, 'hello']])
  })

  it.each([
    { name: 'unselected', props: {}, disabled: true },
    {
      name: 'selected',
      props: { isOpenResponseDisabled: false },
      disabled: false,
    },
    {
      name: 'read only',
      props: { isOpenResponseDisabled: false, readOnly: true },
      disabled: true,
    },
  ])('open response when $name', ({ props, disabled }) => {
    const input = mountRadio({ label: 'Other', ...props }).get(
      'input[type="text"]'
    )

    expect((input.element as HTMLInputElement).disabled).toBe(disabled)
  })
})
