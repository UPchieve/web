import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { useVuelidate } from '@vuelidate/core'
import FormCheckBox from '@/components/FormCheckBox.vue'
import FormEmail from '@/components/FormEmail.vue'
import FormPassword from '@/components/FormPassword.vue'
import AnalyticsService from '@/services/AnalyticsService'

const global = { stubs: { 'v-icon': true } }

// Validates child fields through the parent's collected state, as the signup forms do.
function mountInForm(props: { isRequired: boolean; modelValue: boolean }) {
  const Parent = defineComponent({
    setup() {
      const v$ = useVuelidate()
      const result = ref('')
      async function validate() {
        result.value = String(await v$.value.$validate())
      }
      return () =>
        h('div', [
          h(FormCheckBox, { label: 'Agree', ...props }),
          h('button', { 'data-testid': 'validate', onClick: validate }),
          h('span', { 'data-testid': 'validation-result' }, result.value),
        ])
    },
  })
  return mount(Parent, { global })
}

describe('FormCheckBox', () => {
  it.each([
    { isRequired: true, modelValue: false, valid: false },
    { isRequired: true, modelValue: true, valid: true },
    { isRequired: false, modelValue: false, valid: true },
  ])('parent validation %o', async ({ isRequired, modelValue, valid }) => {
    const wrapper = mountInForm({ isRequired, modelValue })

    await wrapper.find('[data-testid="validate"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="validation-result"]').text()).toBe(
      String(valid)
    )
  })

  it('emits the new checked state', async () => {
    const wrapper = mount(FormCheckBox, {
      props: { label: 'Agree' },
      attrs: { 'data-testid': 'agree-checkbox' },
    })
    await wrapper.find('[data-testid="agree-checkbox"]').setValue(true)

    expect(wrapper.emitted('update:modelValue')).toEqual([[true]])
  })
})

describe('FormEmail', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each([
    { value: '', required: true, message: 'Required' },
    { value: 'bad', required: true, message: 'Not a valid email address' },
    { value: '', required: false, message: '' },
    { value: 'a@b.co', required: true, message: '' },
  ])('blur with %o', async ({ value, required, message }) => {
    const wrapper = mount(FormEmail, {
      props: { modelValue: value, isRequired: required, testid: 'email-field' },
      global,
    })
    await wrapper.find('[data-testid="email-field"]').trigger('blur')

    const error = wrapper.find('[data-testid="text-field-error"]')
    if (message) expect(error.text()).toBe(message)
    else expect(error.exists()).toBe(false)
  })

  it('emits the typed value and reports the blur event once', async () => {
    const capture = vi
      .spyOn(AnalyticsService, 'captureEvent')
      .mockImplementation(() => undefined)
    const wrapper = mount(FormEmail, {
      props: {
        modelValue: 'a@b.co',
        blurEvent: 'entered-email',
        testid: 'email-field',
      },
      global,
    })
    const input = wrapper.find('[data-testid="email-field"]')
    await input.setValue('c@d.co')
    await input.trigger('blur')
    await input.trigger('blur')

    expect(wrapper.emitted('update:modelValue')).toEqual([['c@d.co']])
    expect(capture).toHaveBeenCalledTimes(1)
    expect(capture).toHaveBeenCalledWith('entered-email')
  })
})

describe('FormPassword', () => {
  it.each([
    { value: 'abc', met: [false, false, true, false] },
    { value: 'Abcdefg1', met: [true, true, true, true] },
  ])('marks the requirements met for $value', ({ value, met }) => {
    const wrapper = mount(FormPassword, {
      props: { modelValue: value },
      global,
    })
    const rows = wrapper.findAll('[data-testid="password-requirement"]')

    expect(rows.map((r) => r.classes().includes('valid'))).toEqual(met)
  })

  it.each([
    { value: '', required: true, props: {}, message: 'Required' },
    {
      value: 'abc',
      required: true,
      props: {},
      message: "Doesn't meet requirements",
    },
    {
      value: 'abc',
      required: true,
      props: { showPasswordRequirements: false },
      message: '',
    },
    {
      value: 'abc',
      required: false,
      props: {},
      message: "Doesn't meet requirements",
    },
  ])('blur with %o', async ({ value, required, props, message }) => {
    const wrapper = mount(FormPassword, {
      props: {
        modelValue: value,
        isRequired: required,
        testid: 'password-field',
        ...props,
      },
      global,
    })
    await wrapper.find('[data-testid="password-field"]').trigger('blur')

    const error = wrapper.find('[data-testid="text-field-error"]')
    if (message) expect(error.text()).toBe(message)
    else expect(error.exists()).toBe(false)
  })
})
