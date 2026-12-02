import BecomeVolunteerAd from '@/components/BecomeVolunteerAd.vue'
import NetworkService from '@/services/NetworkService'
import AnalyticsService from '@/services/AnalyticsService'
import LoggerService from '@/services/LoggerService'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { useUserStore } from '@/stores/user'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'
import {
  networkErrorFromServer,
  networkFailure,
} from '../helpers/network-error'

const { toastCreate } = vi.hoisted(() => ({
  toastCreate: vi.fn(async () => ({ present: vi.fn() })),
}))

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push: vi.fn() }),
}))

vi.mock('@ionic/vue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@ionic/vue')>()),
  toastController: { create: toastCreate },
}))

describe('BecomeVolunteerAd', () => {
  beforeEach(() => {
    toastCreate.mockClear()
    vi.spyOn(AnalyticsService, 'captureEvent').mockImplementation(() => {})
    vi.spyOn(LoggerService, 'noticeError').mockImplementation(() => {})
    useUserStore().setUser({ id: 'user-1' })
    useFeatureFlagsStore().multivariantFlags[
      POSTHOG_FEATURE_FLAGS.SHOW_STUDENT_TO_VOLUNTEER_HOURS_PAGE
    ] = 'control'
  })

  it.each([
    [
      '422 with a clientMessage',
      networkErrorFromServer(422, {
        err: 'User already has volunteer role',
        clientMessage: 'User already has volunteer role',
      }),
      'User already has volunteer role',
    ],
    [
      '500 with only err',
      networkErrorFromServer(500, { err: 'boom' }),
      'Something went wrong. Please try again.',
    ],
    [
      'network failure',
      networkFailure(),
      'Something went wrong. Please try again.',
    ],
  ])('toasts the right text on a %s', async (_name, error, expected) => {
    vi.spyOn(NetworkService, 'addVolunteerRoleForStudent').mockRejectedValue(
      error
    )
    const wrapper = mount(BecomeVolunteerAd, {
      global: { stubs: { 'router-link': true } },
    })

    await wrapper.get('[data-testid="become-volunteer-cta"]').trigger('click')
    await flushPromises()

    expect(toastCreate).toHaveBeenCalledWith(
      expect.objectContaining({ message: expected })
    )
  })
})
