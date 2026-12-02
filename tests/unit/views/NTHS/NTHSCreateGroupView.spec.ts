import NTHSCreateGroupView from '@/views/NTHS/NTHSCreateGroupView.vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
  default: { createNTHSGroup: vi.fn(), editNTHSGroup: vi.fn() },
}))

function mountView(approvalExpiresAt: string | null) {
  const nths = useNthsStore()
  nths.NTHSGroups = []
  nths.NTHSCandidateApplicationStatus = 'approved'
  nths.approvalExpiresAt = approvalExpiresAt
  return mount(NTHSCreateGroupView)
}

async function submitCreate(
  approvalExpiresAt: string | null,
  { flush = true } = {}
) {
  const wrapper = mountView(approvalExpiresAt)
  await wrapper.find('#chapter-name').setValue('My chapter')
  await wrapper.find('form').trigger('submit')
  if (flush) await flushPromises()
  return wrapper
}

enableAutoUnmount(afterEach)
afterEach(() => vi.useRealTimers())

describe('NTHSCreateGroupView', () => {
  it('shows the date the approval runs out', () => {
    const wrapper = mountView('2999-03-05T12:00:00.000Z')
    expect(wrapper.text()).toContain('March 5')
  })

  it('stores the created chapter once the celebration hold ends', async () => {
    vi.useFakeTimers()
    const group = { groupInfo: { id: 'g1', name: 'My chapter' } }
    vi.mocked(NetworkService.createNTHSGroup).mockResolvedValue({
      group,
    } as never)

    const wrapper = await submitCreate(null, { flush: false })
    await vi.advanceTimersByTimeAsync(2499)
    expect(useNthsStore().NTHSGroups).toEqual([])
    await vi.advanceTimersByTimeAsync(501)

    expect(useNthsStore().NTHSGroups).toEqual([group])
    expect(wrapper.text()).not.toContain('Unknown error')
  })

  describe('create fails with a 422', () => {
    const past = '2020-01-01T00:00:00.000Z'
    const future = '2999-01-01T00:00:00.000Z'

    it.each([
      ['the approval has expired', past, true],
      ['the approval is still open', future, false],
      ['no deadline is on file', null, false],
    ])('when %s', async (_, approvalExpiresAt, redirects) => {
      replace.mockClear()
      vi.mocked(NetworkService.createNTHSGroup).mockRejectedValue(
        networkErrorFromServer(422, { err: 'School already claimed' })
      )
      const wrapper = await submitCreate(approvalExpiresAt)

      if (redirects) {
        expect(replace).toHaveBeenCalledWith('/groups/application-expired')
        expect(wrapper.text()).not.toContain('School already claimed')
      } else {
        expect(replace).not.toHaveBeenCalled()
        expect(wrapper.text()).toContain('School already claimed')
      }
    })
  })

  it('sends a coach who is already in a group to their groups', async () => {
    replace.mockClear()
    vi.mocked(NetworkService.createNTHSGroup).mockRejectedValue(
      networkErrorFromServer(400, { err: 'User already in a group' })
    )

    await submitCreate(null)

    expect(replace).toHaveBeenCalledWith('/groups')
  })

  it('shows the server text and logs it when the create fails with a 500', async () => {
    const noticeError = vi
      .spyOn(LoggerService, 'noticeError')
      .mockImplementation(() => {})
    vi.mocked(NetworkService.createNTHSGroup).mockRejectedValue(
      networkErrorFromServer(500, { err: 'boom' })
    )

    const wrapper = await submitCreate(null)

    expect(wrapper.text()).toContain('Unknown error, please try again: boom')
    expect(noticeError).toHaveBeenCalledWith('boom')
  })

  it('shows the plain error and logs the failure when there is no response', async () => {
    const noticeError = vi
      .spyOn(LoggerService, 'noticeError')
      .mockImplementation(() => {})
    const failure = networkFailure()
    vi.mocked(NetworkService.createNTHSGroup).mockRejectedValue(failure)

    const wrapper = await submitCreate(null)

    expect(wrapper.text()).toContain('Unknown error, please try again')
    expect(wrapper.text()).not.toContain('undefined')
    expect(noticeError).toHaveBeenCalledWith(failure)
  })
})
