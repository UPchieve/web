import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import CoachModeTransition from '@/views/CoachModeTransition.vue'
import UserService from '@/services/UserService'

const push = vi.fn()
vi.mock('vue-router', () => ({ useRouter: () => ({ push }) }))
vi.mock('@/services/UserService', () => ({
  default: { switchActiveRole: vi.fn().mockResolvedValue('volunteer') },
}))

describe('regular coach transition', () => {
  it('waits for the screen and the role switch before opening the dashboard', async () => {
    const wrapper = mount(CoachModeTransition, {
      global: { stubs: { ConfettiTransition: true } },
    })
    await flushPromises()
    expect(UserService.switchActiveRole).toHaveBeenCalledWith('volunteer')
    expect(push).not.toHaveBeenCalled()
    wrapper.findComponent({ name: 'ConfettiTransition' }).vm.$emit('ready')
    await flushPromises()
    expect(push).toHaveBeenCalledWith('/dashboard')
    wrapper.unmount()
  })
})
