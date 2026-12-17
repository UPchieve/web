<script setup lang="ts">
import LargeButton from '@/components/LargeButton.vue'
import NetworkService, { isNetworkError } from '@/services/NetworkService'
import { useRouter } from 'vue-router'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import LoggerService from '@/services/LoggerService'
import { useNthsStore } from '@/stores/nths'
import { nthsDestination } from '@/views/NTHS/nths-route-helpers'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'
import nthsLogo from '@/assets/nths/nths-logo.svg?url'
import { useCelebrationsStore } from '@/stores/celebrations'

const nths = useNthsStore()
const router = useRouter()
const celebrations = useCelebrationsStore()
const hasGroup = computed(() => nths.NTHSGroups.length)
const errorMessage = ref('')
const canRetry = ref(true)
const creating = ref(false)
const progress = ref(0)
let progressTimer: ReturnType<typeof setInterval> | undefined
let holdTimer: ReturnType<typeof setTimeout> | undefined
let unmounted = false

onBeforeUnmount(() => {
  unmounted = true
  clearInterval(progressTimer)
})

watch(
  () => hasGroup.value,
  (len) => {
    if (len > 0) router.replace('/groups')
  }
)

async function createTeam() {
  creating.value = true
  try {
    errorMessage.value = ''
    const result = await NetworkService.createNTHSGroup()
    if (!result.group?.groupInfo?.id) {
      throw new Error('Chapter creation response is missing a chapter ID')
    }
    AnalyticsService.captureEvent(EVENTS.NTHS_CHAPTER_CREATED)
    if (unmounted) {
      nths.setNTHSGroups([result.group])
      return
    }
    progress.value = 0
    progressTimer = setInterval(() => {
      progress.value = Math.min(progress.value + 1, 100)
      if (progress.value === 100) clearInterval(progressTimer)
    }, 20)
    const transitionFinished = new Promise<void>((resolve) => {
      holdTimer = setTimeout(resolve, 2500)
    })
    celebrations.celebrate()
    await transitionFinished
    nths.setNTHSGroups([result.group])
  } catch (e) {
    clearInterval(progressTimer)
    clearTimeout(holdTimer)
    if (unmounted) return
    if (isNetworkError(e) && e.status !== undefined) {
      // A coach with another tab open may already belong to a group.
      if (e.serverMessage === 'User already in a group') {
        router.replace('/groups')
      } else if (e.status === 422) {
        // Besides an expired approval, 422 covers rule hits such as a school
        // already claimed, whose message is shown as is and which a retry
        // can't change.
        if (nthsDestination() === 'expired') {
          router.replace('/groups/application-expired')
        } else {
          creating.value = false
          errorMessage.value =
            e.serverMessage || 'Unknown error, please try again'
          canRetry.value = !e.serverMessage
        }
      } else {
        creating.value = false
        errorMessage.value = 'Unknown error, please try again'
        LoggerService.noticeError(e.serverMessage)
      }
    } else {
      creating.value = false
      errorMessage.value = 'Unknown error, please try again'
      LoggerService.noticeError(e)
    }
  }
}

onMounted(createTeam)
</script>

<template>
  <div v-if="creating" class="building" role="status" aria-live="polite">
    <div
      class="progress-track"
      data-testid="founding-progress"
      role="progressbar"
      aria-label="Building your chapter experience"
      :aria-valuenow="progress"
      aria-valuemin="0"
      aria-valuemax="100"
    >
      <div class="progress-fill" :style="{ width: `${progress}%` }" />
    </div>
    <h1>Building your chapter experience</h1>
  </div>
  <div v-else-if="errorMessage" class="page">
    <div class="form">
      <img class="logo" :src="nthsLogo" alt="National Tutoring Honor Society" />
      <span class="error" data-testid="founding-error" role="alert">{{
        errorMessage
      }}</span>
      <div class="actions">
        <LargeButton
          v-if="canRetry"
          variant="primary-blue"
          :show-arrow="false"
          data-testid="founding-retry"
          @click="createTeam"
          >Try again</LargeButton
        >
        <LargeButton
          v-else
          variant="primary-blue"
          :show-arrow="false"
          routeTo="/dashboard"
          data-testid="founding-dashboard"
          >Back to dashboard</LargeButton
        >
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.building {
  min-height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 24px;
  padding: 24px;
  background: white;
  text-align: center;
}
.progress-track {
  width: min(50%, 600px);
  height: 8px;
  border-radius: 8px;
  background: #e3f8f2;
  overflow: hidden;
}
.progress-fill {
  height: 100%;
  background: #16d2aa;
}
.building h1 {
  font-size: 26px;
  line-height: 1.2;
  font-weight: 500;
  margin: 0;
}
.page {
  display: flex;
  justify-content: center;
  min-height: 100%;
  padding: 24px 24px 80px;
  background-color: #eef4f2;
  background-image: radial-gradient(#dce7e4 0.8px, transparent 0.8px);
  background-size: 15px 15px;
}
.form {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 366px;
  text-align: center;
}
.logo {
  width: 190px;
  align-self: center;
  margin-bottom: 22px;
}
.actions {
  display: flex;
  margin-top: 12px;
}
.actions :deep(button),
.actions :deep(a) {
  width: 100%;
  border-radius: 13px;
}
.error {
  color: $c-error-red;
  margin-top: 8px;
}
</style>
