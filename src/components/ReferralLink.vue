<template>
  <div class="referral-link" @click="copyLink">
    <input
      type="text"
      :value="referralLink"
      class="referral-link__link"
      autocomplete="off"
      disabled
    />
    <span class="referral-link__copy-message">
      {{ copyMessage }}
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useUserStore } from '@/stores/user'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'
import config from '@/config'

const emit = defineEmits<{ copied: [] }>()

const { user, userType } = storeToRefs(useUserStore())
const copyMessage = ref('Copy')

const referralLink = computed(() => {
  const { referralCode } = user.value
  if (import.meta.env.NODE_ENV === 'development') {
    return `http://localhost:8080/referral/${referralCode}`
  } else {
    return `${config.serverRoot}/referral/${referralCode}`
  }
})

async function copyLink() {
  if (!navigator.clipboard) {
    return
  }
  try {
    await navigator.clipboard.writeText(referralLink.value)
    AnalyticsService.captureEvent(EVENTS.USER_COPIED_REFERRAL_LINK, {
      userType: userType.value,
    })
    copyMessage.value = 'Copied'
    emit('copied')
    setTimeout(() => {
      copyMessage.value = 'Copy'
    }, 3000)
  } catch {
    copyMessage.value = 'Copy'
  }
}
</script>

<style lang="scss" scoped>
.referral-link {
  @include flex-container(row, space-between, center);
  border: 1px solid $c-border-grey;
  border-radius: 8px;
  padding: 0.4em 1em;
  align-self: center;
  margin: 2.4em auto;
  width: 90%;

  @include breakpoint-above('medium') {
    width: 80%;
  }

  &__link {
    text-overflow: ellipsis;
    padding-right: 2em;
    cursor: pointer;
    border: 0;
    width: 100%;
    background-color: transparent;
    @include font-category('body');

    @include breakpoint-above('medium') {
      text-overflow: initial;
      padding-right: 1em;
    }
  }

  &__copy-message {
    margin: 0;
    padding: 0;
    cursor: pointer;
    color: $c-success-green;
    @include font-category('body');
  }
}
</style>
