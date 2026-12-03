import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import NTHSJoinTransition from '@/views/NTHS/NTHSJoinTransition.vue'
import NetworkService from '@/services/NetworkService'
import UserService from '@/services/UserService'
import { useNthsStore } from '@/stores/nths'
import { useUserStore } from '@/stores/user'
import { useCelebrationsStore } from '@/stores/celebrations'
import { networkErrorFromServer } from '../helpers/network-error'

const replace = vi.fn()
const push = vi.fn()
vi.mock('@/router', () => ({ default: { push: vi.fn() } }))
vi.mock('vue-router', async (original) => ({
  ...(await original<typeof import('vue-router')>()),
  useRoute: () => ({ query: { inviteCode: 'TEAM123' } }),
  useRouter: () => ({ replace, push }),
}))
vi.mock('@/services/UserService', () => ({
  default: { setProfile: vi.fn(), switchActiveRole: vi.fn() },
}))
vi.mock('@/services/NetworkService', async (original) => ({
  ...(await original<typeof import('@/services/NetworkService')>()),
  default: { joinStudentToNTHSGroup: vi.fn() },
}))

describe('student invite coach transition', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    useUserStore().setUser({ id: 'student-1', userType: 'student' })
    useNthsStore().pendingStudentInvite = {
      userId: 'student-1',
      inviteCode: 'TEAM123',
      grade: '10th',
      secondaryEmail: 'student@example.org',
      hadDetails: true,
      agreed: true,
    }
  })

  it('joins successfully before celebrating and switching roles', async () => {
    let finishJoin!: (value: any) => void
    vi.mocked(NetworkService.joinStudentToNTHSGroup).mockReturnValue(
      new Promise((resolve) => {
        finishJoin = resolve
      })
    )
    const celebrate = vi.spyOn(useCelebrationsStore(), 'celebrate')
    const wrapper = mount(NTHSJoinTransition, {
      global: { stubs: { VProgressLinear: true } },
    })
    await flushPromises()
    expect(UserService.setProfile).toHaveBeenCalledWith({ gradeLevel: '10th' })
    expect(celebrate).not.toHaveBeenCalled()
    expect(UserService.switchActiveRole).not.toHaveBeenCalled()
    finishJoin({ groups: [] })
    await flushPromises()
    expect(celebrate).toHaveBeenCalledOnce()
    expect(UserService.switchActiveRole).toHaveBeenCalledWith('volunteer')
    expect(useNthsStore().pendingInviteAgreement).toEqual({
      userId: 'student-1',
      inviteCode: 'TEAM123',
    })
    wrapper.unmount()
  })

  it('returns to the form with the entered details when joining fails', async () => {
    vi.mocked(NetworkService.joinStudentToNTHSGroup).mockRejectedValue(
      networkErrorFromServer(403, {
        clientMessage: 'Chapter is closed',
        code: 'CLOSED',
      })
    )
    const celebrate = vi.spyOn(useCelebrationsStore(), 'celebrate')
    const wrapper = mount(NTHSJoinTransition, {
      global: { stubs: { VProgressLinear: true } },
    })
    await flushPromises()
    expect(celebrate).not.toHaveBeenCalled()
    expect(UserService.switchActiveRole).not.toHaveBeenCalled()
    expect(useNthsStore().pendingStudentInvite).toMatchObject({
      grade: '10th',
      secondaryEmail: 'student@example.org',
      agreed: true,
      error: 'Chapter is closed',
      errorCode: 'CLOSED',
    })
    expect(replace).toHaveBeenCalledWith({
      path: '/join-team/TEAM123',
    })
    wrapper.unmount()
  })

  it('hides internal details from unexpected server errors', async () => {
    vi.mocked(NetworkService.joinStudentToNTHSGroup).mockRejectedValue(
      networkErrorFromServer(500, { err: 'database constraint secret' })
    )
    const wrapper = mount(NTHSJoinTransition, {
      global: { stubs: { VProgressLinear: true } },
    })
    await flushPromises()
    expect(useNthsStore().pendingStudentInvite?.error).toBe(
      'Something went wrong. Please try again.'
    )
    wrapper.unmount()
  })

  it('returns to the invite without celebrating if the pending join was lost', async () => {
    useNthsStore().pendingStudentInvite = null
    const celebrate = vi.spyOn(useCelebrationsStore(), 'celebrate')
    const wrapper = mount(NTHSJoinTransition, {
      global: { stubs: { VProgressLinear: true } },
    })
    await flushPromises()
    expect(replace).toHaveBeenCalledWith({ path: '/join-team/TEAM123' })
    expect(celebrate).not.toHaveBeenCalled()
    expect(UserService.switchActiveRole).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it.each(['success', 'failure'])(
    'does not change screens or switch roles after leaving during a join %s',
    async (outcome) => {
      let resolveJoin!: (value: any) => void
      let rejectJoin!: (error: unknown) => void
      vi.mocked(NetworkService.joinStudentToNTHSGroup).mockReturnValue(
        new Promise((resolve, reject) => {
          resolveJoin = resolve
          rejectJoin = reject
        })
      )
      const celebrate = vi.spyOn(useCelebrationsStore(), 'celebrate')
      const wrapper = mount(NTHSJoinTransition, {
        global: { stubs: { VProgressLinear: true } },
      })
      await flushPromises()
      wrapper.unmount()
      if (outcome === 'success') resolveJoin({ groups: [] })
      else rejectJoin(new Error('join failed'))
      await flushPromises()
      expect(celebrate).not.toHaveBeenCalled()
      expect(UserService.switchActiveRole).not.toHaveBeenCalled()
      expect(replace).not.toHaveBeenCalled()
      expect(push).not.toHaveBeenCalled()
    }
  )

  it('does not start a join after leaving while the grade update is pending', async () => {
    let finishGrade!: () => void
    vi.mocked(UserService.setProfile).mockReturnValue(
      new Promise((resolve) => {
        finishGrade = resolve
      })
    )
    const wrapper = mount(NTHSJoinTransition, {
      global: { stubs: { VProgressLinear: true } },
    })
    await flushPromises()
    wrapper.unmount()
    finishGrade()
    await flushPromises()
    expect(NetworkService.joinStudentToNTHSGroup).not.toHaveBeenCalled()
    expect(UserService.switchActiveRole).not.toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
  })
})
