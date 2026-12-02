<template>
  <div :class="overlay && 'overlay'">
    <Spinner :width="width" :height="height" />
    <div v-if="message" class="message">{{ message }}</div>
  </div>
</template>

<script setup lang="ts">
import Spinner from '@/components/Spinner.vue'

withDefaults(
  defineProps<{
    overlay?: boolean
    height?: number
    width?: number
    message?: string
  }>(),
  { height: 64, width: 64 }
)
</script>

<style lang="scss" scoped>
.overlay {
  @include flex-container(column, center, center);
  position: absolute;
  background-color: rgba($c-background-grey, 0.4);
  top: 0;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 1;
}
</style>
