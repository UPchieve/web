import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Gleap from 'gleap'
import AdminTestAudience from '@/views/Admin/AdminTestAudience.vue'
import NetworkService from '@/services/NetworkService'
import { networkErrorFromServer } from '../../helpers/network-error'

describe('AdminTestAudience', () => {
  let identify: ReturnType<typeof vi.spyOn>
  let getUserId: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    identify = vi.spyOn(Gleap, 'identify')
    getUserId = vi.spyOn(NetworkService, 'adminGetUserIdFromEmail')
    identify.mockImplementation(() => undefined as never)
    getUserId.mockResolvedValue({ userId: 'u-1' })
  })

  async function submit(button: string) {
    const wrapper = mount(AdminTestAudience)
    await wrapper.get('#user-id').setValue('a@b.org')
    const selector = button === 'add-to-audience' ? 'button' : 'button + button'
    await wrapper.get(selector).trigger('click')
    await flushPromises()
    return wrapper
  }

  it.each([
    { button: 'add-to-audience', value: 1 },
    { button: 'remove-from-audience', value: 0 },
  ])(
    '$button identifies the user with value $value',
    async ({ button, value }) => {
      const wrapper = await submit(button)
      expect(getUserId).toHaveBeenCalledWith('a@b.org')
      expect(identify).toHaveBeenCalledWith('u-1', { value })
      expect(wrapper.text()).not.toContain('An error occurred')
    }
  )

  it.each([
    { button: 'add-to-audience', lookup: 'fails' },
    { button: 'remove-from-audience', lookup: 'fails' },
    { button: 'add-to-audience', lookup: 'finds no user' },
  ])(
    '$button shows an error when the lookup $lookup',
    async ({ button, lookup }) => {
      if (lookup === 'fails')
        getUserId.mockRejectedValue(networkErrorFromServer(500, { err: 'x' }))
      else getUserId.mockResolvedValue({})
      const wrapper = await submit(button)
      expect(identify).not.toHaveBeenCalled()
      expect(wrapper.text()).toContain('An error occurred')
    }
  )

  it('disables both buttons until an email is typed', () => {
    const wrapper = mount(AdminTestAudience)
    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
    expect(wrapper.get('button + button').attributes('disabled')).toBeDefined()
  })
})
