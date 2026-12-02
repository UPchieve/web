<template>
  <div class="RejoinSessionModal">
    <h1 class="RejoinSessionModal-title">Chat in session</h1>
    <h2 class="RejoinSessionModal-subtitle">
      End your current chat to start a new chat. What would you like to do with
      your current chat?
    </h2>

    <div class="RejoinSessionModal-buttons">
      <large-button primary @click="rejoin">Return to chat</large-button>
      <large-button secondary @click="end">End chat</large-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useAppModalStore } from '@/stores/app/modal'
import { useAppStore } from '@/stores/app'
import { useSessionStore } from '@/stores/session'
import * as sessionUtils from '@/utils/session'
import SessionService from '@/services/SessionService'
import LargeButton from '@/components/LargeButton.vue'

const router = useRouter()
const { mobileMode } = storeToRefs(useAppStore())
const { sessionPath, roleInCurrentSession } = storeToRefs(useSessionStore())
const { userType } = storeToRefs(useUserStore())
const { hide: hideAppModal } = useAppModalStore()

// Hide modal if mobileMode becomes false
watch(mobileMode, (value) => {
  if (!value) hideAppModal()
})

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
h1,
h2,
p {
  margin: 0;
  padding: 0;
}

.RejoinSessionModal {
  @include flex-container(column);
  @include child-spacing(top, 16px);
}

.RejoinSessionModal-title {
  @include font-category('display-small');
}

.RejoinSessionModal-subtitle {
  @include font-category('body');
  color: $c-secondary-grey;
}

.RejoinSessionModal-buttons {
  @include flex-container(column);
  @include child-spacing(top, 16px);
  margin-top: 40px;
}
</style>
