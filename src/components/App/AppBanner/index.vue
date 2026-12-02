<template>
  <banner-template @close="bannerStore.hide()">
    <component v-if="bannerComponent" :is="bannerComponent" />
  </banner-template>
</template>

<script setup lang="ts">
import { computed, type Component } from 'vue'
import { storeToRefs } from 'pinia'
import { useAppBannerStore } from '@/stores/app/banner'
import BannerTemplate from './BannerTemplate.vue'
import MobileAppNoticeBanner from './MobileAppNoticeBanner.vue'

const banners: Record<string, Component> = { MobileAppNoticeBanner }

const bannerStore = useAppBannerStore()
const { component } = storeToRefs(bannerStore)

const bannerComponent = computed(() =>
  component.value ? banners[component.value] : undefined
)
</script>
