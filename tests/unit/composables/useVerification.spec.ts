import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useVerification } from '@/composables/useVerification'
import { VERIFICATION_TYPE } from '@/consts'
import AnalyticsService from '@/services/AnalyticsService'
import NetworkService from '@/services/NetworkService'
import { useUserStore } from '@/stores/user'
import { networkErrorFromServer } from '../helpers/network-error'

function setup() {
  const verification = useVerification({
    verificationType: VERIFICATION_TYPE.EMAIL_FOR_EMAIL,
  })
  verification.email.value = 'sam@example.com'
  verification.verificationCode.value = '123456'
  return verification
}

describe('useVerification', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.spyOn(AnalyticsService, 'captureEvent').mockResolvedValue()
  })

  it('sets error to the server err and rethrows when sending is rejected', async () => {
    vi.spyOn(NetworkService, 'sendVerification').mockRejectedValue(
      networkErrorFromServer(422, { err: 'Too many codes requested' })
    )
    const { sendCode, error } = setup()

    await expect(sendCode()).rejects.toThrow('Too many codes requested')
    expect(error.value).toBe('Too many codes requested')
  })

  it('sets error to the server err and rethrows when confirming is rejected', async () => {
    vi.spyOn(NetworkService, 'confirmVerification').mockRejectedValue(
      networkErrorFromServer(422, { err: 'Code expired' })
    )
    const { handleCodeConfirmation, error } = setup()

    await expect(handleCodeConfirmation()).rejects.toThrow('Code expired')
    expect(error.value).toBe('Code expired')
  })

  it('falls back to the request message when confirming fails without an err body', async () => {
    vi.spyOn(NetworkService, 'confirmVerification').mockRejectedValue(
      networkErrorFromServer(500, {})
    )
    const { handleCodeConfirmation, error } = setup()

    await expect(handleCodeConfirmation()).rejects.toThrow(
      'Request failed with status code 500'
    )
    expect(error.value).toBe('Request failed with status code 500')
  })

  it('sets error when the code is not accepted', async () => {
    vi.spyOn(NetworkService, 'confirmVerification').mockResolvedValue({
      success: false,
    })
    const { handleCodeConfirmation, error } = setup()

    await expect(handleCodeConfirmation()).rejects.toThrow(
      'most recent verification code'
    )
    expect(error.value).toContain('most recent verification code')
  })

  it('adds the verified email to the user when the code is accepted', async () => {
    vi.spyOn(NetworkService, 'confirmVerification').mockResolvedValue({
      success: true,
    })
    const { handleCodeConfirmation, error } = setup()

    await handleCodeConfirmation()

    expect(error.value).toBe('')
    expect(useUserStore().user).toMatchObject({
      email: 'sam@example.com',
      emailVerified: true,
    })
  })
})
