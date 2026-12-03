<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { secondsInMs } from '@/utils/time-utils'

defineProps<{ failed: boolean }>()
const emit = defineEmits<{ (e: 'ready'): void }>()
const progress = ref(0)
let intervalId: ReturnType<typeof setInterval> | undefined
let readyTimeout: ReturnType<typeof setTimeout> | undefined

onMounted(() => {
  intervalId = setInterval(
    () => {
      if (progress.value === 100) {
        clearInterval(intervalId)
        readyTimeout = setTimeout(() => emit('ready'), secondsInMs(0.5))
      } else {
        progress.value++
      }
    },
    secondsInMs(2) / 100
  )
})

onUnmounted(() => {
  clearInterval(intervalId)
  clearTimeout(readyTimeout)
})
</script>

<template>
  <div v-if="!failed" class="main-container">
    <div class="loader-container">
      <v-progress-linear
        class="loader"
        determinate
        :modelValue="progress"
        bgColor="#16D2AA"
        color="#16D2AA"
        :rounded="true"
        height="8"
      />
    </div>
    <h1>Building your coaching experience</h1>
  </div>
  <div class="main-container" v-else>
    <h1>There was an issue switching to Coach Mode.</h1>
    <span>Sending you back to your dashboard...</span>
  </div>
</template>

<style lang="scss" scoped>
h1 {
  font-weight: 600;
  color: $c-soft-black;
  width: 40%;
  text-align: center;

  @include breakpoint-below('medium') {
    width: 70%;
  }
}

.main-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 100%;
  width: 100%;
  justify-content: center;
  background-color: white;
  gap: 24px;
}

.loader-container {
  width: 50%;
}
</style>
