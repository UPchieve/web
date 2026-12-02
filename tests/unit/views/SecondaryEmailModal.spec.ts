import { beforeEach, describe, expect, test, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import FormEmail from '@/components/FormEmail.vue'
import FormInput from '@/components/FormInput.vue'
import AnalyticsService from '@/services/AnalyticsService'
import NetworkService from '@/services/NetworkService'
import { useUserStore } from '@/stores/user'
import SecondaryEmailModal from '@/views/SecondaryEmailModal.vue'
import {
  networkErrorFromServer,
  networkFailure,
} from '../helpers/network-error'

const ERROR = '[data-testid="secondary-email-error"]'

async function submitEmail() {
  const wrapper = mount(SecondaryEmailModal)
  await wrapper.findComponent(FormEmail).setValue('second@example.com')
  await wrapper.get('[data-testid="secondary-email-form"]').trigger('submit')
  await flushPromises()
  return wrapper
}

async function submitCode(wrapper: VueWrapper) {
  await wrapper.findComponent(FormInput).setValue('123456')
  await wrapper
    .get('[data-testid="secondary-email-code-form"]')
    .trigger('submit')
  await flushPromises()
}

describe('SecondaryEmailModal', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useUserStore().user = {
      id: 'user-1',
      firstName: 'Ada',
      email: 'ada@example.com',
    }
    vi.spyOn(AnalyticsService, 'captureEvent').mockResolvedValue()
  })

  test('shows the generic message when sending fails without a response', async () => {
    vi.spyOn(NetworkService, 'sendVerification').mockRejectedValue(
      networkFailure()
    )

    const wrapper = await submitEmail()

    const alert = wrapper.find(ERROR)
    expect(alert.exists()).toBe(true)
    expect(alert.text()).toContain('second@example.com')
  })

  test('shows the server error when sending is rejected with a 422', async () => {
    vi.spyOn(NetworkService, 'sendVerification').mockRejectedValue(
      networkErrorFromServer(422, { err: 'Too many codes requested' })
    )

    const wrapper = await submitEmail()

    expect(wrapper.get(ERROR).text()).toBe('Too many codes requested')
  })

  test('shows an error when the code is not accepted', async () => {
    vi.spyOn(NetworkService, 'sendVerification').mockResolvedValue(undefined)
    const confirm = vi
      .spyOn(NetworkService, 'confirmVerification')
      .mockResolvedValue({ success: false })
    const wrapper = await submitEmail()

    await submitCode(wrapper)

    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({ verificationCode: '123456' })
    )
    expect(wrapper.get(ERROR).text()).toContain('Invalid verification code')
  })

  test('emits completed when the code is accepted', async () => {
    vi.spyOn(NetworkService, 'sendVerification').mockResolvedValue(undefined)
    vi.spyOn(NetworkService, 'confirmVerification').mockResolvedValue({
      success: true,
    })
    const wrapper = await submitEmail()

    await submitCode(wrapper)

    wrapper.unmount()
    expect(wrapper.emitted('completed')).toEqual([['second@example.com']])
  })

  test('shows the server error when confirming is rejected with a 422', async () => {
    vi.spyOn(NetworkService, 'sendVerification').mockResolvedValue(undefined)
    vi.spyOn(NetworkService, 'confirmVerification').mockRejectedValue(
      networkErrorFromServer(422, { err: 'Code expired' })
    )
    const wrapper = await submitEmail()

    await submitCode(wrapper)

    expect(wrapper.get(ERROR).text()).toBe('Code expired')
  })
})
