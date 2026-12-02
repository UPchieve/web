import LoginView from '@/views/LoginView.vue'
import AuthService from '@/services/AuthService'
import router from '@/router'
import store from '@/store'
import vuetify from '@/plugins/vuetify'
import type { LegacyUserPublic } from '@/types/users'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let query: Record<string, string> = {}

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: () => ({ query }),
}))

// Vitest runs in a real browser where location.assign cannot be spied on, so
// the redirect case goes to this page plus a hash, which doesn't reload
const samePageWithHash = () =>
  `${location.pathname}${location.search}#after-login`

describe('LoginView signIn', () => {
  beforeEach(() => {
    vi.spyOn(AuthService, 'login').mockResolvedValue({
      id: 'user-1',
    } as LegacyUserPublic)
    vi.spyOn(router, 'push').mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    window.location.hash = ''
  })

  it.each([
    ['a redirect', samePageWithHash, '#after-login', false],
    ['no redirect', () => null, '', true],
  ])('with %s', async (_name, redirect, hash, pushesHome) => {
    const value = redirect()
    query = value ? { redirect: value } : {}
    const wrapper = mount(LoginView, {
      global: { plugins: [router, store, vuetify] },
    })
    await wrapper.find('input[type="email"]').setValue('test@example.com')
    await wrapper.find('input[type="password"]').setValue('test-password')
    await wrapper.find('[data-testid="loginButton"]').trigger('click')
    await flushPromises()

    expect(window.location.hash).toBe(hash)
    // The app's 401 handler can also push /login during this test, so check only
    // for signIn's push home
    expect(vi.mocked(router.push).mock.calls.some(([to]) => to === '/')).toBe(
      pushesHome
    )
  })
})
