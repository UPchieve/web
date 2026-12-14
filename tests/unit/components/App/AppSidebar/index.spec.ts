import { describe, expect, it } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { useUserStore } from '@/stores/user'
import { useAppStore } from '@/stores/app'
import { useAppHeaderStore } from '@/stores/app/header'
import { useAppSidebarStore } from '@/stores/app/sidebar'
import AppSidebar from '@/components/App/AppSidebar/index.vue'
import SidebarInfo from '@/components/App/AppSidebar/SidebarInfo.vue'
import SidebarLinks from '@/components/App/AppSidebar/SidebarLinks.vue'

type SidebarOptions = {
  mobileMode: boolean
  showHeader: boolean
  isSidebarCollapsed: boolean
  isAuthenticated: boolean
}

const getWrapper = (overrides: Partial<SidebarOptions> = {}) => {
  const options: SidebarOptions = {
    mobileMode: false,
    showHeader: true,
    isSidebarCollapsed: true,
    isAuthenticated: true,
    ...overrides,
  }

  useAppHeaderStore().setIsShown(options.showHeader)
  if (options.isSidebarCollapsed) useAppSidebarStore().collapse()
  else useAppSidebarStore().expand()

  useAppStore().mobileMode = options.mobileMode

  useUserStore().setUser({
    id: options.isAuthenticated ? '123' : undefined,
  })

  return shallowMount(AppSidebar)
}

describe('AppSidebar', () => {
  describe('layout', () => {
    it('has collapse class when `isSidebarCollapsed` is true', () => {
      const collapsed = getWrapper({
        mobileMode: true,
        isSidebarCollapsed: true,
      })
      expect(collapsed.classes('AppSidebar--collapsed')).toBe(true)

      const expanded = getWrapper({
        mobileMode: true,
        isSidebarCollapsed: false,
      })
      expect(expanded.classes('AppSidebar--collapsed')).toBe(false)

      // Class should be present only for `mobileMode`
      const desktop = getWrapper({ mobileMode: false })
      expect(desktop.classes('AppSidebar--collapsed')).toBe(false)
    })

    it('has header class when `showHeader` is true', () => {
      let mobile = getWrapper({ mobileMode: true, showHeader: true })
      let desktop = getWrapper({ mobileMode: false, showHeader: true })
      expect(mobile.classes('AppSidebar--header')).toBe(true)
      expect(desktop.classes('AppSidebar--header')).toBe(true)

      mobile = getWrapper({ mobileMode: true, showHeader: false })
      desktop = getWrapper({ mobileMode: false, showHeader: false })
      expect(mobile.classes('AppSidebar--header')).toBe(false)
      expect(desktop.classes('AppSidebar--header')).toBe(false)
    })

    it('mobile', () => {
      const wrapper = getWrapper({ mobileMode: true })
      expect(wrapper.classes('AppSidebar')).toBe(true)

      const content = wrapper.find('.AppSidebar-content')
      expect(content.exists()).toBe(true)

      const info = content.findComponent(SidebarInfo)
      expect(info.exists()).toBe(true)

      const links = content.findComponent(SidebarLinks)
      expect(links.exists()).toBe(true)
    })

    it('desktop', () => {
      const wrapper = getWrapper({ mobileMode: false })
      expect(wrapper.classes('AppSidebar')).toBe(true)

      const content = wrapper.find('.AppSidebar-content')
      expect(content.exists()).toBe(true)

      const info = content.findComponent(SidebarInfo)
      expect(info.exists()).toBe(true)

      const links = content.findComponent(SidebarLinks)
      expect(links.exists()).toBe(true)
    })
  })
})
