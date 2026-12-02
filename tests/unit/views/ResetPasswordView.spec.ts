import { beforeEach, describe, expect, test, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import NetworkService from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import ResetPasswordView from '@/views/ResetPasswordView.vue'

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
      .mockResolvedValue({ status: 200, data: { msg: 'Email sent' } } as never)

    const wrapper = await submitEmail('sam@example.com')

    expect(sendReset).toHaveBeenCalledWith({ email: 'sam@example.com' })
    expect(wrapper.get(SELECTORS.message).text()).toBe('Email sent')
    expect(wrapper.find(SELECTORS.submit).exists()).toBe(false)
  })

  test.each([
    {
      name: 'shows the server error without logging a 422',
      rejection: { response: { status: 422, data: { err: 'Unknown email' } } },
      shown: 'Unknown email',
      logged: false,
    },
    {
      name: 'logs other failures and shows the fallback',
      rejection: { response: { status: 500, data: {} } },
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
