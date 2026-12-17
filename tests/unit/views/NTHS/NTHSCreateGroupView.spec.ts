import NTHSCreateGroupView from '@/views/NTHS/NTHSCreateGroupView.vue'
import LargeButton from '@/components/LargeButton.vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useNthsStore } from '@/stores/nths'
import NetworkService from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import {
  networkErrorFromServer,
  networkFailure,
} from '../../helpers/network-error'

const replace = vi.fn()
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ replace }),
}))
vi.mock('@/services/NetworkService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/NetworkService')>()),
  default: { createNTHSGroup: vi.fn() },
}))

const createNTHSGroup = vi.mocked(NetworkService.createNTHSGroup)

function mountView(approvalExpiresAt: string | null = null) {
  const nths = useNthsStore()
  nths.NTHSGroups = []
  nths.NTHSCandidateApplicationStatus = 'approved'
  nths.approvalExpiresAt = approvalExpiresAt
  return mount(NTHSCreateGroupView)
}

enableAutoUnmount(afterEach)
beforeEach(() => {
  createNTHSGroup.mockReset()
  replace.mockClear()
})
afterEach(() => vi.useRealTimers())

describe('NTHSCreateGroupView', () => {
  it('creates the chapter once on mount with no name, then stores it after the hold', async () => {
    vi.useFakeTimers()
    const group = { groupInfo: { id: 'g1', name: 'NTHS Chapter 3' } }
    createNTHSGroup.mockResolvedValue({ group } as never)

    const wrapper = mountView()
    await vi.advanceTimersByTimeAsync(2499)

    expect(createNTHSGroup).toHaveBeenCalledTimes(1)
    expect(createNTHSGroup).toHaveBeenCalledWith()
    expect(wrapper.find('[data-testid="founding-progress"]').exists()).toBe(
      true
    )
    expect(useNthsStore().NTHSGroups).toEqual([])

    expect(replace).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(501)
    expect(useNthsStore().NTHSGroups).toEqual([group])
    expect(replace).toHaveBeenCalledWith('/groups')
  })

  it('shows the founding screen while the request is pending', async () => {
    createNTHSGroup.mockReturnValue(new Promise(() => {}))
    const wrapper = mountView()
    await nextTick()
    expect(wrapper.find('[data-testid="founding-progress"]').exists()).toBe(
      true
    )
    expect(wrapper.find('[data-testid="founding-error"]').exists()).toBe(false)
  })

  it('stores the new chapter when the coach left before the request resolved', async () => {
    const group = { groupInfo: { id: 'g1', name: 'NTHS Chapter 3' } }
    let resolve: (value: never) => void = () => {}
    createNTHSGroup.mockReturnValue(new Promise((r) => (resolve = r)))

    const wrapper = mountView()
    wrapper.unmount()
    resolve({ group } as never)
    await flushPromises()

    expect(useNthsStore().NTHSGroups).toEqual([group])
  })

  it('leaves the coach where they are when the request fails after they left', async () => {
    let reject: (reason: unknown) => void = () => {}
    createNTHSGroup.mockReturnValue(new Promise((_, r) => (reject = r)))

    const wrapper = mountView()
    wrapper.unmount()
    reject(networkErrorFromServer(422, { err: 'User already in a group' }))
    await flushPromises()

    expect(replace).not.toHaveBeenCalled()
  })

  it('sends a coach who is already in a group to their groups', async () => {
    createNTHSGroup.mockRejectedValue(
      networkErrorFromServer(422, { err: 'User already in a group' })
    )
    mountView()
    await flushPromises()
    expect(replace).toHaveBeenCalledWith('/groups')
  })

  it('sends a coach whose approval has expired to the expired page', async () => {
    createNTHSGroup.mockRejectedValue(
      networkErrorFromServer(422, { err: 'School already claimed' })
    )
    const wrapper = mountView('2020-01-01T00:00:00.000Z')
    await flushPromises()

    expect(replace).toHaveBeenCalledWith('/groups/application-expired')
    expect(wrapper.find('[data-testid="founding-error"]').exists()).toBe(false)
  })

  it.each([
    [
      'the approval is still open',
      '2999-01-01T00:00:00.000Z',
      'School already claimed',
      'School already claimed',
      'founding-dashboard',
      '/dashboard',
    ],
    [
      'no deadline is on file',
      null,
      'School already claimed',
      'School already claimed',
      'founding-dashboard',
      '/dashboard',
    ],
    [
      'the server sends no message',
      null,
      '',
      'Unknown error, please try again',
      'founding-retry',
      undefined,
    ],
  ])(
    'shows the 422 message when %s',
    async (_, approvalExpiresAt, err, shown, button, routeTo) => {
      const other =
        button === 'founding-dashboard'
          ? 'founding-retry'
          : 'founding-dashboard'
      createNTHSGroup.mockRejectedValue(networkErrorFromServer(422, { err }))
      const wrapper = mountView(approvalExpiresAt)
      await flushPromises()

      expect(replace).not.toHaveBeenCalled()
      expect(wrapper.find('[data-testid="founding-error"]').text()).toBe(shown)
      expect(wrapper.find(`[data-testid="${button}"]`).exists()).toBe(true)
      expect(wrapper.find(`[data-testid="${other}"]`).exists()).toBe(false)
      expect(wrapper.findComponent(LargeButton).props('routeTo')).toBe(routeTo)
    }
  )

  it('shows and logs a 500', async () => {
    const noticeError = vi
      .spyOn(LoggerService, 'noticeError')
      .mockImplementation(() => {})
    createNTHSGroup.mockRejectedValue(
      networkErrorFromServer(500, { err: 'boom' })
    )

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('[data-testid="founding-error"]').text()).toBe(
      'Unknown error, please try again'
    )
    expect(noticeError).toHaveBeenCalledWith('boom')
  })

  it('shows and logs a failure with no response', async () => {
    const noticeError = vi
      .spyOn(LoggerService, 'noticeError')
      .mockImplementation(() => {})
    const error = networkFailure()
    createNTHSGroup.mockRejectedValue(error)

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('[data-testid="founding-error"]').text()).toBe(
      'Unknown error, please try again'
    )
    expect(noticeError).toHaveBeenCalledWith(error)
  })

  it('posts again when Try again is clicked', async () => {
    vi.spyOn(LoggerService, 'noticeError').mockImplementation(() => {})
    createNTHSGroup.mockRejectedValue(
      networkErrorFromServer(500, { err: 'boom' })
    )
    const wrapper = mountView()
    await flushPromises()

    createNTHSGroup.mockReturnValue(new Promise(() => {}))
    await wrapper.find('[data-testid="founding-retry"]').trigger('click')

    expect(createNTHSGroup).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[data-testid="founding-progress"]').exists()).toBe(
      true
    )
  })
})
