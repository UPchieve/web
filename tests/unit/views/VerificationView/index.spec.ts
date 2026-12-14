import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { useUserStore } from '@/stores/user'
import AuthService from '@/services/AuthService'
import VerificationView from '@/views/VerificationView/index.vue'
import { afterEach, beforeEach, describe, expect, it, test, vi } from 'vitest'

const push = vi.fn()
let query: Record<string, string> = {}
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push }),
  useRoute: () => ({ query }),
}))

describe('VerificationView', () => {
  enableAutoUnmount(afterEach)

  beforeEach(() => {
    vi.resetAllMocks()
    query = {}
    vi.spyOn(AuthService, 'initiateVerification').mockResolvedValue(undefined)
    vi.spyOn(AuthService, 'confirmVerification').mockResolvedValue({
      success: true,
    })
  })

  const getWrapper = (
    overrides: { user?: { state?: { user?: Record<string, unknown> } } } = {}
  ) => {
    useUserStore().setUser({
      email: 'testEmail@gmail.com',
      phone: null,
      emailVerified: false,
      phoneVerified: false,
      verified: false,
      ...(overrides?.user?.state?.user ?? {}),
    })
    return mount(VerificationView)
  }

  describe('Rendering the VerificationMethodSelector', () => {
    it('Should render VerificationMethodSelector', () => {
      const wrapper = getWrapper()
      expect(
        wrapper.find('[data-testid="verification-method-selector"]').exists()
      ).toBeTruthy()
      expect(wrapper.find('#verification-code-field').exists()).toBeFalsy()
    })
  })

  describe('Verified', () => {
    it.each([
      ['/groups/apply', '/groups/apply'],
      ['//example.com', '/'],
    ])(
      'navigates safely after verification with redirect %s',
      async (redirect, destination) => {
        query = { redirect }
        const wrapper = getWrapper()
        await wrapper.find('[data-testid="send-code-btn"]').trigger('click')
        await flushPromises()
        await wrapper.find('#verification-code-field').setValue('123456')
        await wrapper.find('[data-testid="verify-code-btn"]').trigger('click')
        await flushPromises()
        expect(push).toHaveBeenCalledWith(destination)
      }
    )
    test('should update the user and go to the dashboard once verified by email', async () => {
      const wrapper = getWrapper()
      await wrapper.find('[data-testid="send-code-btn"]').trigger('click')
      await flushPromises()

      await wrapper.find('#verification-code-field').setValue('123456')
      await wrapper.find('[data-testid="verify-code-btn"]').trigger('click')
      await flushPromises()

      expect(useUserStore().user).toMatchObject({
        verified: true,
        emailVerified: true,
        phoneVerified: false,
        phone: null,
      })
      expect(push).toHaveBeenCalledWith('/')
    })

    test('should update the user and go to the dashboard once verified by SMS', async () => {
      const wrapper = getWrapper({
        user: { state: { user: { phone: '+18605551234' } } },
      })
      await wrapper.find('[data-testid="sms-radio-option"]').setValue()
      await wrapper.find('[data-testid="send-code-btn"]').trigger('click')
      await flushPromises()

      await wrapper.find('#verification-code-field').setValue('123456')
      await wrapper.find('[data-testid="verify-code-btn"]').trigger('click')
      await flushPromises()

      expect(useUserStore().user).toMatchObject({
        verified: true,
        phoneVerified: true,
        phone: '+18605551234',
      })
      expect(push).toHaveBeenCalledWith('/')
    })
  })
})
