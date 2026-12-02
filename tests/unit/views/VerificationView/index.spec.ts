import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createStore, type Store } from 'vuex'
import { storeOptions, type RootState } from '@/store'
import AuthService from '@/services/AuthService'
import VerificationView from '@/views/VerificationView/index.vue'
import { vi, describe, expect, afterEach, beforeEach, it } from 'vitest'
import { axiosResponse } from '../../fixtures/axios-response'

const push = vi.fn()
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push }),
}))

describe('VerificationView', () => {
  enableAutoUnmount(afterEach)

  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(AuthService, 'initiateVerification').mockResolvedValue(
      axiosResponse(undefined)
    )
    vi.spyOn(AuthService, 'confirmVerification').mockResolvedValue(
      axiosResponse({ success: true })
    )
  })

  let store: Store<RootState>

  const getWrapper = (
    overrides: {
      user?: {
        state?: { user?: Record<string, unknown> }
        getters?: Record<string, unknown>
      }
    } = {}
  ) => {
    store = createStore({
      modules: {
        ...storeOptions.modules,
        user: {
          ...storeOptions.modules.user,
          state: {
            ...storeOptions.modules.user.state,
            user: {
              email: 'testEmail@gmail.com',
              phone: null,
              emailVerified: false,
              phoneVerified: false,
              verified: false,
              ...(overrides?.user?.state?.user ?? {}),
            },
          },
          getters: {
            ...storeOptions.modules.user.getters,
            ...(overrides?.user?.getters ?? {}),
          },
        },
      },
    })
    return mount(VerificationView, {
      global: { plugins: [store] },
    })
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
    test('should update the user and go to the dashboard once verified by email', async () => {
      const wrapper = getWrapper()
      await wrapper.find('[data-testid="send-code-btn"]').trigger('click')
      await flushPromises()

      await wrapper.find('#verification-code-field').setValue('123456')
      await wrapper.find('[data-testid="verify-code-btn"]').trigger('click')
      await flushPromises()

      expect(store.state.user.user).toMatchObject({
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

      expect(store.state.user.user).toMatchObject({
        verified: true,
        phoneVerified: true,
        phone: '+18605551234',
      })
      expect(push).toHaveBeenCalledWith('/')
    })
  })
})
