import { afterEach, describe, expect, test, vi } from 'vitest'
import {
  shallowMount,
  mount,
  DOMWrapper,
  type VueWrapper,
} from '@vue/test-utils'
import { nextTick } from 'vue'
import router from '@/router'
import { useUserStore } from '@/stores/user'
import vuetify from '@/plugins/vuetify'

import { useAppStore } from '@/stores/app'
import SidebarInfo from '@/components/App/AppSidebar/SidebarInfo.vue'

const getWrapper = (options: {
  mobileMode: boolean
  isAuthenticated: boolean
}) => {
  useAppStore().mobileMode = options.mobileMode
  useUserStore().setUser({
    id: options.isAuthenticated ? '123' : undefined,
    userType: 'volunteer',
  })
  return shallowMount(SidebarInfo, {
    global: {
      plugins: [router],
    },
  })
}

test('shows correct layout when logged out', () => {
  const loggedOut = getWrapper({ isAuthenticated: false, mobileMode: false })

  expect(loggedOut.find('.first-name').exists()).toBe(false)
  expect(loggedOut.find('.account-type').exists()).toBe(false)
  expect(loggedOut.find('.indicator').exists()).toBe(false)
  loggedOut.unmount()
})

describe('user menu', () => {
  let wrapper: VueWrapper

  afterEach(() => {
    wrapper.unmount()
  })

  const getMountedWrapper = async () => {
    useAppStore().mobileMode = false
    useUserStore().setUser({ id: '123', userType: 'volunteer' })
    wrapper = mount(SidebarInfo, {
      attachTo: document.body,
      global: { plugins: [router, vuetify] },
    })
    await nextTick()
    // The v-menu content is teleported out of the component, so query the whole document for it.
    return new DOMWrapper(document.body)
  }

  test('closes the menu after choosing Profile', async () => {
    const body = await getMountedWrapper()
    vi.spyOn(router, 'push').mockResolvedValue(undefined)

    await wrapper.find('[data-testid="menu-container"]').trigger('click')
    await nextTick()
    expect(wrapper.find('#info-container').attributes('aria-expanded')).toBe(
      'true'
    )
    expect(body.find('[data-testid="menu-row-profile"]').exists()).toBe(true)

    await body.find('[data-testid="menu-row-profile"]').trigger('click')
    await nextTick()

    expect(router.push).toHaveBeenCalledWith('/profile')
    expect(wrapper.find('#info-container').attributes('aria-expanded')).toBe(
      'false'
    )
  })
})
