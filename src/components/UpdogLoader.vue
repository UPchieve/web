<template>
  <updog-paws-up-right v-if="isFlipped" />
  <updog-paws-up-left v-else />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import UpdogPawsUpLeft from '@/assets/updog-paws-up-left.svg'
import UpdogPawsUpRight from '@/assets/updog-paws-up-right.svg'

const isFlipped = ref(false)
let intervalId: ReturnType<typeof setInterval> | undefined

onMounted(() => {
  intervalId = setInterval(() => {
    // We could flip the image by adding a class to the one of the images,
    // but the "UP" on UPdog gets flipped to "PU". That's why
    // we use two images flip horizontally
    isFlipped.value = !isFlipped.value
  }, 500)
})

onBeforeUnmount(() => {
  clearInterval(intervalId)
})
</script>
