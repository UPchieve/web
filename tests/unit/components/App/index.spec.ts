import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import router from '@/router'
import vuetify from '@/plugins/vuetify'
import { useAppStore } from '@/stores/app'
import { useAppHeaderStore } from '@/stores/app/header'
import { useAppSidebarStore } from '@/stores/app/sidebar'
import { useAppModalStore } from '@/stores/app/modal'
import App from '@/components/App/index.vue'
import AppHeader from '@/components/App/AppHeader/index.vue'
import AppSidebar from '@/components/App/AppSidebar/index.vue'
import AppModal from '@/components/App/AppModal/index.vue'
import QueueDrawer from '@/views/Queue/QueueDrawer.vue'
import { useUserStore } from '@/stores/user'
import { useSessionStore } from '@/stores/session'
import { nextTick } from 'vue'

type WrapperOptions = {
  showHeader?: boolean
  showSidebar?: boolean
  showModal?: boolean
  mockRoute?: { name: string; path: string; params?: object; query?: object }
  stubs?: Record<string, boolean>
}

const getWrapper = (overrides: WrapperOptions = {}) => {
  const options = {
    showHeader: true,
    showSidebar: true,
    showModal: false,
    mockRoute: {
      path: '/dashboard',
      params: {},
      query: {},
      name: 'DashboardView',
    },
    ...overrides,
  }

  useAppHeaderStore().setIsShown(options.showHeader)
  if (options.showSidebar) useAppSidebarStore().show()
  if (options.showModal) useAppModalStore().show()

  return mount(App, {
    attachTo: window.document.body,
    global: {
      plugins: [router, vuetify],
      mocks: {
        $route: options.mockRoute,
      },
      stubs: options.stubs,
    },
  })
}

describe('App', () => {
  it('syncs viewport state when the mobile breakpoint changes', () => {
    const originalMatchMedia = window.matchMedia.bind(window)
    const mobileModeMediaQuery = originalMatchMedia('(max-width: 767px)')
    const addEventListener = vi.spyOn(mobileModeMediaQuery, 'addEventListener')
    const removeEventListener = vi.spyOn(
      mobileModeMediaQuery,
      'removeEventListener'
    )
    const matchMedia = vi
      .spyOn(window, 'matchMedia')
      .mockImplementation((query) =>
        query === '(max-width: 767px)'
          ? mobileModeMediaQuery
          : originalMatchMedia(query)
      )

    const wrapper = getWrapper()
    const breakpointChangeHandler = addEventListener.mock.calls.find(
      ([event]) => event === 'change'
    )?.[1] as EventListener
    breakpointChangeHandler(
      new MediaQueryListEvent('change', { matches: true })
    )

    expect(useAppStore().mobileMode).toBe(true)
    wrapper.unmount()
    expect(removeEventListener).toHaveBeenCalledWith(
      'change',
      breakpointChangeHandler
    )
    matchMedia.mockRestore()
  })

  it('renders expected elements', () => {
    const wrapper = getWrapper().find('#app')
    expect(wrapper.classes('App')).toBe(true)
    expect(wrapper.findComponent(AppHeader).exists()).toBe(true)
    expect(wrapper.findComponent(AppSidebar).exists()).toBe(true)
    expect(wrapper.findComponent(AppModal).exists()).toBe(false)
    expect(
      wrapper.find('[data-testid="refresh-app-alert"]').exists()
    ).toBeTruthy()

    const routerViewWrapper = wrapper.find('.App-router-view-wrapper')
    expect(routerViewWrapper.exists()).toBe(true)
    expect(routerViewWrapper.element.tagName).toBe('DIV')
    expect(routerViewWrapper.classes()).toEqual([
      'App-router-view-wrapper',
      'App-router-view-wrapper--header',
      'App-router-view-wrapper--sidebar',
    ])
  })

  it('conditionally shows `AppHeader`', () => {
    const wrapper = getWrapper({ showHeader: false })
    expect(wrapper.findComponent(AppHeader).exists()).toBe(true)
    // Chromium 159 computes no style for unslotted ion-content children, so isVisible() misses v-show.
    expect(wrapper.findComponent(AppHeader).element.style.display).toBe('none')

    const routerViewWrapper = wrapper.find('.App-router-view-wrapper')
    expect(routerViewWrapper.classes('App-router-view-wrapper--header')).toBe(
      false
    )
  })

  it('conditionally renders `AppSidebar`', () => {
    const wrapper = getWrapper({ showSidebar: false })
    expect(wrapper.findComponent(AppSidebar).exists()).toBe(false)

    const routerViewWrapper = wrapper.find('.App-router-view-wrapper')
    expect(routerViewWrapper.classes('App-router-view-wrapper--sidebar')).toBe(
      false
    )
  })

  it('conditionally renders `AppModal`', () => {
    const wrapper = getWrapper({ showModal: true })
    expect(wrapper.findComponent(AppModal).exists()).toBe(true)
  })

  it('does not render the RefreshAppAlert if in SessionView', () => {
    const mockSessionRoute = {
      name: 'SessionView',
      path: '/session/:topic/:subTopic/:sessionId?',
    }
    const wrapper = getWrapper({ mockRoute: mockSessionRoute })
    const refreshAppAlert = wrapper.find('[data-testid="refresh-app-alert"]')
    expect(refreshAppAlert.exists()).toBeFalsy()
  })

  describe('queue drawer', () => {
    const coach = { id: 'coach-1', userType: 'volunteer' }

    const mountWithOpenDrawer = async () => {
      useUserStore().setUser(coach)
      useAppStore().setHasQueueDrawer(true)
      const wrapper = getWrapper({
        showSidebar: false,
        stubs: { QueueDrawer: true },
      })
      await nextTick()
      return wrapper
    }

    it('is mounted for a logged-in coach who opened it', async () => {
      const wrapper = await mountWithOpenDrawer()
      expect(wrapper.findComponent(QueueDrawer).exists()).toBe(true)
    })

    it('is unmounted and reset when the user logs out', async () => {
      const wrapper = await mountWithOpenDrawer()

      useUserStore().clear()
      await nextTick()

      expect(wrapper.findComponent(QueueDrawer).exists()).toBe(false)
      expect(wrapper.find('.coach-dock').exists()).toBe(false)
      expect(useAppStore().hasQueueDrawer).toBe(false)
    })

    it('is unmounted and reset when the user switches to student mode', async () => {
      const wrapper = await mountWithOpenDrawer()

      useUserStore().addToUser({ userType: 'student' })
      await nextTick()

      expect(wrapper.findComponent(QueueDrawer).exists()).toBe(false)
      expect(wrapper.find('.coach-dock').exists()).toBe(false)
      expect(useAppStore().hasQueueDrawer).toBe(false)
    })

    it('closes when a session starts and stays closed after it ends', async () => {
      const wrapper = await mountWithOpenDrawer()
      const createdAt = new Date().toISOString()

      useSessionStore().setSession({ createdAt })
      await nextTick()
      expect(wrapper.findComponent(QueueDrawer).exists()).toBe(false)
      expect(useAppStore().hasQueueDrawer).toBe(false)

      useSessionStore().setSession({
        createdAt,
        endedAt: new Date().toISOString(),
      })
      await nextTick()
      expect(wrapper.findComponent(QueueDrawer).exists()).toBe(false)
      expect(useAppStore().hasQueueDrawer).toBe(false)
    })

    it('does not open from a click made during a session once it ends', async () => {
      const wrapper = await mountWithOpenDrawer()
      const createdAt = new Date().toISOString()
      useSessionStore().setSession({ createdAt })
      await nextTick()

      useAppStore().setHasQueueDrawer(true)
      await nextTick()
      useSessionStore().setSession({
        createdAt,
        endedAt: new Date().toISOString(),
      })
      await nextTick()

      expect(wrapper.findComponent(QueueDrawer).exists()).toBe(false)
    })
  })
})
