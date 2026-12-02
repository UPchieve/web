<template>
  <div id="verification-header">
    <span id="header-message"
      >Your account {{ verificationMethodText }} is unverified.
    </span>
    <LargeButton id="verify-button" primary @click="openVerificationModal"
      >Verify now!</LargeButton
    >
  </div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useUserStore } from '@/stores/user'
import { useAppModalStore } from '@/stores/app/modal'
import LargeButton from '@/components/LargeButton.vue'
import { EVENTS, VERIFICATION_METHOD } from '@/consts'
import AnalyticsService from '@/services/AnalyticsService'

const { user } = storeToRefs(useUserStore())
const { show: showAppModal } = useAppModalStore()

const verificationMethod = VERIFICATION_METHOD.EMAIL
const verificationMethodText = 'email address'

function openVerificationModal() {
  showAppModal({
    component: 'VerificationAppModal',
  })
  AnalyticsService.captureEvent(EVENTS.VERIFICATION_HEADER_CLICKED, {
    verificationMethod,
    userId: user.value.id,
  })
}
</script>

<style lang="scss" scoped>
#verification-header {
  @include header-child;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  text-align: center;
  background-color: $c-warning-orange;

  #header-message {
    color: $upchieve-white;
    margin-left: auto;
    font-weight: 500;
  }
}

#verify-button {
  color: $c-soft-black;

  margin-left: auto;
  background-color: $upchieve-white;
  border: none;
  border-radius: 20px;
  padding: 0.4em 1.2em;
  font-weight: 600;

  &:hover {
    background-color: darken($upchieve-white, 5%);
  }
}
</style>
