<template>
  <div class="ConnectionTroubleModal">
    <h1 class="ConnectionTroubleModal-title">Connection Problems</h1>
    <div class="ConnectionTroubleModal-message">
      {{ modalData.message }}
    </div>
    <large-button v-if="mobileMode" primary @click="onAccept">{{
      modalData.acceptText
    }}</large-button>
  </div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { useAppStore } from '@/stores/app'
import LargeButton from '@/components/LargeButton.vue'

const props = defineProps<{
  modalData: {
    message: string
    acceptText: string
    abortFunction: () => void
  }
}>()

const { mobileMode } = storeToRefs(useAppStore())
const router = useRouter()

function onAccept() {
  props.modalData.abortFunction()
  router.push('/')
}
</script>

<style lang="scss" scoped>
.ConnectionTroubleModal {
  @include flex-container(column);
  @include child-spacing(top, 24px);
  @include breakpoint-above('medium') {
    @include child-spacing(top, 16px);
  }
}

.ConnectionTroubleModal-title {
  @include font-category('display-small');
  @include breakpoint-above('medium') {
    margin-top: 24px;
  }
}

.ConnectionTroubleModal-message {
  @include font-category('body');
}
</style>
