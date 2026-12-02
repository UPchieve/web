<template><span></span></template>
<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue'

defineOptions({ name: 'document-title' })

const props = defineProps<{
  title: string
}>()

const previousTitle = document.title

watch(
  () => props.title,
  (title) => {
    document.title = title
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  document.title = previousTitle
})
</script>
<style lang="scss" scoped>
span {
  width: 0;
  height: 0;
  display: none;
}
</style>
