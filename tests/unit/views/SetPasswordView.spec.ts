import { beforeEach, describe, expect, test, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import FormEmail from '@/components/FormEmail.vue'
import FormPassword from '@/components/FormPassword.vue'
import LoggerService from '@/services/LoggerService'
import NetworkService from '@/services/NetworkService'
import SetPasswordView from '@/views/SetPasswordView.vue'
import { networkErrorFromServer } from '../helpers/network-error'

async function submitNewPassword() {
  const wrapper = mount(SetPasswordView, {
    props: { token: 'reset-token' },
    global: { stubs: { RouterLink: true, 'v-icon': true } },
  })
  await wrapper.findComponent(FormEmail).setValue('sam@example.com')
  const [password, repeat] = wrapper.findAllComponents(FormPassword)
  await password.setValue('Newpassword1!')
  await repeat.setValue('Newpassword1!')
  const submit = wrapper
    .findAll<HTMLButtonElement>('button')
    .find((button) => button.text() === 'Reset Password')
  expect(submit, 'Reset Password button').toBeDefined()
  await submit?.trigger('click')
  await flushPromises()
  return wrapper
}

describe('SetPasswordView', () => {
  let noticeError: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    setActivePinia(createPinia())
    noticeError = vi
      .spyOn(LoggerService, 'noticeError')
      .mockImplementation(() => {})
  })

  test('sends the token and credentials and shows success', async () => {
    const confirmReset = vi
      .spyOn(NetworkService, 'confirmReset')
      .mockResolvedValue(undefined)

    const wrapper = await submitNewPassword()

    expect(confirmReset).toHaveBeenCalledWith({
      token: 'reset-token',
      email: 'sam@example.com',
      password: 'Newpassword1!',
      newpassword: 'Newpassword1!',
    })
    expect(wrapper.findComponent(FormEmail).exists()).toBe(false)
  })

  test.each([
    {
      name: 'shows the server error without logging a 422',
      rejection: networkErrorFromServer(422, { err: 'Reset link expired' }),
      shown: 'Reset link expired',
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
    vi.spyOn(NetworkService, 'confirmReset').mockRejectedValue(rejection)

    const wrapper = await submitNewPassword()

    expect(wrapper.text()).toContain(shown)
    expect(noticeError).toHaveBeenCalledTimes(logged ? 1 : 0)
  })
})
