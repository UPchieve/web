<template>
  <span
    @click="handleAction"
    @keydown.enter="handleAction"
    :tabindex="tabindex"
  >
    <component class="icon" :is="icon" />
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useAppSidebarStore } from '@/stores/app/sidebar'
import HambugerIcon from '@/assets/hamburger.svg'
import CrossIcon from '@/assets/cross.svg'

defineOptions({ name: 'HamburgerButton' })

defineProps<{ tabindex?: number }>()

const sidebarStore = useAppSidebarStore()
const { isCollapsed } = storeToRefs(sidebarStore)

const icon = computed(() => (isCollapsed.value ? HambugerIcon : CrossIcon))

function handleAction() {
  if (isCollapsed.value) {
    sidebarStore.expand()
  } else {
    sidebarStore.collapse()
  }
}
</script>

<style lang="scss" scoped>
.icon {
  cursor: pointer;
  width: 20px;
  height: 20px;
}
</style>
