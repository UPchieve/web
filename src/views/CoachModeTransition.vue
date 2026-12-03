<script lang="ts" setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import ConfettiTransition from '@/components/ConfettiTransition.vue'
import UserService from '@/services/UserService'
import { useCelebrationsStore } from '@/stores/celebrations'
import { secondsInMs } from '@/utils/time-utils'

const router = useRouter()
const resolved = ref(false)
const failed = ref(false)
const ready = ref(false)
let isActive = true
let failureTimeout: ReturnType<typeof setTimeout> | undefined

onMounted(async () => {
  useCelebrationsStore().celebrate()
  try {
    await UserService.switchActiveRole('volunteer')
    if (isActive) resolved.value = true
  } catch {
    if (isActive) failed.value = true
  }
})
onUnmounted(() => {
  isActive = false
  clearTimeout(failureTimeout)
})
watch([resolved, ready], ([isResolved, isReady]) => {
  if (isResolved && isReady) router.push('/dashboard')
})
watch(failed, (isFailed) => {
  if (isFailed)
    failureTimeout = setTimeout(() => router.push('/dashboard'), secondsInMs(3))
})
</script>

<template>
  <ConfettiTransition :failed="failed" @ready="ready = true" />
</template>
