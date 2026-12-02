import { describe, expect, it } from 'vitest'
import { useAppStore } from '@/stores/app'
import { useAppHeaderStore } from '@/stores/app/header'
import { useAppSidebarStore } from '@/stores/app/sidebar'

describe('`app` store', () => {
  it('clamps negative window sizes to 0', () => {
    const store = useAppStore()
    store.windowResize({ width: 100, height: 50 })
    expect([store.windowWidth, store.windowHeight]).toEqual([100, 50])

    store.windowResize({ width: -100, height: -50 })
    expect([store.windowWidth, store.windowHeight]).toEqual([0, 0])
  })

  it('compares the window width against a pixel breakpoint', () => {
    const store = useAppStore()
    store.windowResize({ width: 800, height: 600 })
    expect(store.widthLessThanPx(900)).toBe(true)
    expect(store.widthLessThanPx(800)).toBe(false)
  })

  it('showNavigation and hideNavigation toggle the header and sidebar', () => {
    const store = useAppStore()
    store.showNavigation()
    expect(useAppHeaderStore().isShown).toBe(true)
    expect(useAppSidebarStore().isShown).toBe(true)

    store.hideNavigation()
    expect(useAppHeaderStore().isShown).toBe(false)
    expect(useAppSidebarStore().isShown).toBe(false)
  })
})
