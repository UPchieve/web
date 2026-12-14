<template>
  <div class="WaitingPeriod">
    <div class="WaitingPeriod-message" :class="{ mobile: mobileMode }">
      {{ message }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useAppStore } from '@/stores/app'
import { useSessionStore } from '@/stores/session'
import { plural } from '@/utils/plural'

defineOptions({ name: 'waiting-period-header' })

const { mobileMode } = storeToRefs(useAppStore())
const { cooldownMinutes } = storeToRefs(useSessionStore())

const message = computed(() => {
  const minuteTextFormat = plural(cooldownMinutes.value, 'minute')
  return `You must wait at least ${cooldownMinutes.value} ${minuteTextFormat} before requesting a new session.`
})
</script>

<style lang="scss" scoped>
.WaitingPeriod {
  @include header-child;
  @include flex-container(row, center, center);
  text-align: center;

  background-color: $c-warning-orange;
}

.WaitingPeriod-message {
  @include font-category('display-small');
  color: white;

  &.mobile {
    @include font-category('body');
  }
}
</style>
