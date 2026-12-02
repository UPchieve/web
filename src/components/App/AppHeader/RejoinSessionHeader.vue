<template>
  <div :class="isNewHeader.class" data-testid="rejoin-session-header">
    <template v-if="mobileMode">
      <hyperlink-button primary reverse @click="showModal">{{
        message
      }}</hyperlink-button>
    </template>

    <template v-else>
      <div class="RejoinSessionHeader-left" />
      <div class="RejoinSessionHeader-message">{{ message }}</div>
      <div class="RejoinSessionHeader-buttons">
        <hyperlink-button reverse @click="end">End chat</hyperlink-button>
        <large-button
          primary
          reverse
          @click="rejoin"
          :class="isNewHeader.buttonClass"
          >Return to chat</large-button
        >
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useAppModalStore } from '@/stores/app/modal'
import { useAppStore } from '@/stores/app'
import { useSessionStore } from '@/stores/session'
import * as sessionUtils from '@/utils/session'
import SessionService from '@/services/SessionService'
import HyperlinkButton from '@/components/HyperlinkButton.vue'
import LargeButton from '@/components/LargeButton.vue'

const router = useRouter()
const { mobileMode } = storeToRefs(useAppStore())
const { sessionPath, roleInCurrentSession } = storeToRefs(useSessionStore())
const { userType } = storeToRefs(useUserStore())
const { show: showAppModal } = useAppModalStore()

const message = computed(
  () => `You have a chat in session${mobileMode.value ? '' : '.'}`
)
const isNewHeader = {
  class: 'RejoinSessionHeader',
  buttonClass: '',
}

function showModal() {
  showAppModal({
    component: 'RejoinSessionModal',
    data: { backText: 'Dashboard', important: true },
  })
}

function rejoin() {
  if (!roleInCurrentSession.value) return
  sessionUtils.rejoinSession(
    { $router: router },
    sessionPath.value,
    userType.value,
    roleInCurrentSession.value
  )
}

async function end() {
  await SessionService.endAndExitSession()
}
</script>

<style lang="scss" scoped>
.RejoinSessionHeader {
  @include flex-container(row, center, center);
  flex: 1;

  @include breakpoint-above('medium') {
    justify-content: space-around;
  }

  @include header-child;
  background-color: $c-warning-orange;

  &--redesign {
    @include flex-container(row, center, center);
    flex: 1;

    @include breakpoint-above('medium') {
      justify-content: space-around;
    }

    @include header-child;
    background-color: $c-accent;
    box-shadow: 0px 2px 6px rgba(0, 0, 0, 0.1);
  }
}

.RejoinSessionHeader-left {
  display: none;

  @include breakpoint-above('large') {
    display: block;
    flex: 1;
  }
}

.RejoinSessionHeader-message {
  @include font-category('display-small');
  color: white;
}

.RejoinSessionHeader-buttons {
  @include flex-container(row, flex-end, center);
  @include child-spacing(left, 20px);
  @include breakpoint-above('large') {
    flex: 1;
  }

  &--redesign {
    color: $c-soft-black;
  }
}
</style>
