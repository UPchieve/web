import LoginView from '@/views/LoginView.vue'
import AuthService from '@/services/AuthService'
import router from '@/router'
import vuetify from '@/plugins/vuetify'
import {
  confirmPendingSsoLinkCode,
  getPendingSsoLink,
  sendPendingSsoLinkCode,
} from '@/services/NetworkService'
import { SsoProvider } from '@/services/SsoService'
import type { LegacyUserPublic } from '@/types/users'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { networkErrorFromServer } from '../helpers/network-error'
import { createMemoryHistory, createRouter } from 'vue-router'

let query: Record<string, string> = {}

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: () => ({ query }),
}))

vi.mock('@/services/NetworkService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/NetworkService')>()),
  getPendingSsoLink: vi.fn(),
  sendPendingSsoLinkCode: vi.fn(),
  confirmPendingSsoLinkCode: vi.fn(),
}))

// Vitest runs in a real browser where location.assign cannot be spied on, so
// the redirect case goes to this page plus a hash, which doesn't reload
const samePageWithHash = () =>
  `${location.pathname}${location.search}#after-login`

function mountLoginView() {
  return mount(LoginView, {
    global: { plugins: [router, vuetify] },
  })
}

async function mountLinkingClever() {
  query = { linkProvider: SsoProvider.CLEVER }
  const wrapper = mountLoginView()
  await flushPromises()
  return wrapper
}

describe('LoginView signIn', () => {
  it('keeps the destination on the sign-up link', () => {
    query = { redirect: '/groups/apply' }
    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/sign-up', component: { template: '<div />' } }],
    })
    const wrapper = mount(LoginView, {
      global: { plugins: [testRouter, vuetify] },
    })
    const link = wrapper.findAll('a').find((a) => a.text() === 'Sign Up')
    const href = link?.attributes('href')
    if (!href) throw new Error('Sign Up link has no href')
    expect(
      new URL(href, window.location.origin).searchParams.get('redirect')
    ).toBe('/groups/apply')
  })
  beforeEach(() => {
    vi.spyOn(AuthService, 'login').mockResolvedValue({
      user: { id: 'user-1' } as LegacyUserPublic,
      linkedProvider: undefined,
    })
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
    const wrapper = mountLoginView()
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

describe('LoginView, linking Clever with an emailed code', () => {
  it('a code entered after the hold ran out says it took too long and drops the code form', async () => {
    vi.mocked(getPendingSsoLink).mockResolvedValue({
      provider: SsoProvider.CLEVER,
      email: 'held.student@example.com',
      proof: 'code',
      expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    })
    vi.mocked(sendPendingSsoLinkCode).mockResolvedValue(undefined)
    vi.mocked(confirmPendingSsoLinkCode).mockRejectedValue(
      networkErrorFromServer(404, 'Not Found')
    )
    const wrapper = await mountLinkingClever()
    const codeForm = () => wrapper.find('[data-testid="sso-link-code-form"]')

    await codeForm().find('button').trigger('click')
    await flushPromises()
    await codeForm().find('input').setValue('123456')
    await codeForm().find('button[type="submit"]').trigger('click')
    await flushPromises()

    expect(confirmPendingSsoLinkCode).toHaveBeenCalledWith('123456')
    expect(wrapper.find('[data-testid="sso-link-expired"]').exists()).toBe(true)
    expect(codeForm().exists()).toBe(false)
  })
})

describe('LoginView, link page opened with no hold', () => {
  it('shows the normal login form instead of the expired message', async () => {
    vi.mocked(getPendingSsoLink).mockRejectedValue(
      networkErrorFromServer(404, 'Not Found')
    )
    const wrapper = await mountLinkingClever()

    expect(wrapper.find('[data-testid="sso-link-expired"]').exists()).toBe(
      false
    )
    expect(wrapper.find('[data-testid="inputPassword"]').exists()).toBe(true)
  })
})
