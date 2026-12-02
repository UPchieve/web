import { beforeEach, describe, expect, test, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import NetworkService from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import ResetPasswordView from '@/views/ResetPasswordView.vue'
import { networkErrorFromServer } from '../helpers/network-error'

const SENT_MESSAGE =
  'If an account with this email address exists then we will send a password reset email'

const SELECTORS = {
  email: 'input[type="email"]',
  submit: 'button.uc-form-button',
  message: '.message',
  error: '.alert-danger',
}

async function submitEmail(email: string) {
  const wrapper = mount(ResetPasswordView, {
    global: { stubs: { RouterLink: true } },
  })
  await wrapper.get(SELECTORS.email).setValue(email)
  await wrapper.get(SELECTORS.submit).trigger('click')
  await flushPromises()
  return wrapper
}

describe('ResetPasswordView', () => {
  let noticeError: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    noticeError = vi
      .spyOn(LoggerService, 'noticeError')
      .mockImplementation(() => {})
  })

  test('shows the server message and hides the form once the email is sent', async () => {
    const sendReset = vi
      .spyOn(NetworkService, 'sendReset')
      .mockResolvedValue({ msg: SENT_MESSAGE })

    const wrapper = await submitEmail('sam@example.com')

    expect(sendReset).toHaveBeenCalledWith({ email: 'sam@example.com' })
    expect(wrapper.get(SELECTORS.message).text()).toBe(SENT_MESSAGE)
    expect(wrapper.find(SELECTORS.submit).exists()).toBe(false)
  })

  test.each([
    {
      name: 'shows the server error without logging a 422',
      rejection: networkErrorFromServer(422, { err: 'Unknown email' }),
      shown: 'Unknown email',
      logged: false,
    },
    {
      name: 'logs other failures and shows the fallback',
      rejection: networkErrorFromServer(500, {}),
      shown: 'Failed: Please try again.',
      logged: true,
    },
    {
      name: 'shows the fallback when reCAPTCHA rejects',
      rejection: undefined,
      shown: 'Failed: Please try again.',
      logged: true,
    },
  ])('$name', async ({ rejection, shown, logged }) => {
    vi.spyOn(NetworkService, 'sendReset').mockRejectedValue(rejection)

    const wrapper = await submitEmail('sam@example.com')

    expect(wrapper.get(SELECTORS.error).text()).toBe(shown)
    expect(noticeError).toHaveBeenCalledTimes(logged ? 1 : 0)
    expect(wrapper.find(SELECTORS.submit).exists()).toBe(true)
  })
})
