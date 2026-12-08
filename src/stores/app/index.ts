import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { useAppHeaderStore } from '@/stores/app/header'
import { useAppSidebarStore } from '@/stores/app/sidebar'

export const useAppStore = defineStore('app', () => {
  const windowWidth = ref(0)
  const windowHeight = ref(0)
  const mobileMode = ref(false)
  const isWebPageHidden = ref(false)
  const version = ref('')
  const prefersReducedMotion = ref(false)
  const isLoading = ref(true)
  const fromRoute = ref('')
  const fadeInContent = ref(false)
  const hasQueueDrawer = ref(false)

  const widthLessThanPx = computed(() => (px: number) => windowWidth.value < px)
  const isMobileLandscape = computed(
    () => mobileMode.value && windowWidth.value > windowHeight.value
  )
  const isMobilePortrait = computed(
    () => mobileMode.value && windowWidth.value < windowHeight.value
  )

  function setWindowWidth(width = 0) {
    windowWidth.value = Math.max(0, width)
  }
  function setWindowHeight(height = 0) {
    windowHeight.value = Math.max(0, height)
  }
  function setVersion(value: string) {
    version.value = value
  }
  function setPrefersReducedMotion(value: boolean) {
    prefersReducedMotion.value = value
  }
  function setIsLoading(value: boolean) {
    isLoading.value = value
  }
  function setFromRoute(route: string) {
    fromRoute.value = route
  }
  function setFadeInContent(value: boolean) {
    fadeInContent.value = value
  }
  function setHasQueueDrawer(value: boolean) {
    hasQueueDrawer.value = value
  }

  function showNavigation() {
    useAppHeaderStore().setIsShown(true)
    useAppSidebarStore().show()
  }
  function hideNavigation() {
    useAppHeaderStore().setIsShown(false)
    useAppSidebarStore().hide()
  }

  function windowResize({ width, height }: { width: number; height: number }) {
    setWindowWidth(width)
    setWindowHeight(height)
  }
  function mobileModeChange(value: boolean) {
    mobileMode.value = value
  }

  function updateWebPageVisibility(isHidden: boolean) {
    isWebPageHidden.value = isHidden
  }

  return {
    windowWidth,
    windowHeight,
    mobileMode,
    isWebPageHidden,
    version,
    prefersReducedMotion,
    isLoading,
    fromRoute,
    fadeInContent,
    hasQueueDrawer,
    widthLessThanPx,
    isMobileLandscape,
    isMobilePortrait,
    setVersion,
    setPrefersReducedMotion,
    setIsLoading,
    setFromRoute,
    setFadeInContent,
    setHasQueueDrawer,
    showNavigation,
    hideNavigation,
    windowResize,
    mobileModeChange,
    updateWebPageVisibility,
  }
})
