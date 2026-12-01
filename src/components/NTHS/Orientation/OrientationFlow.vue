<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import {
  loadOrientationProgress,
  saveOrientationProgress,
} from './orientationProgress'
import LargeButton from '@/components/LargeButton.vue'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'
import PresidentOrientation from './PresidentOrientation.vue'
import PresidentRole from './PresidentRole.vue'
import ChapterRequirements from './ChapterRequirements.vue'
import RecruitmentSafety from './RecruitmentSafety.vue'
import RecruitmentGuide from './RecruitmentGuide.vue'
import OrientationResources from './OrientationResources.vue'

const props = defineProps<{
  saving?: boolean
  saveError?: boolean
  chapterId?: string
  replay: boolean
  progressGroupId?: string
  progressUserId?: string
}>()
const emit = defineEmits<{ back: []; finish: [] }>()
const saved =
  props.progressGroupId && props.progressUserId
    ? loadOrientationProgress(props.progressGroupId, props.progressUserId)
    : undefined
const currentStep = ref(saved?.currentStep ?? 1)
const stepHeading = ref<HTMLElement | null>(null)
async function focusStep() {
  await nextTick()
  stepHeading.value?.closest('.chapter-hq')?.scrollTo({ top: 0 })
  stepHeading.value?.focus({ preventScroll: true })
}
onMounted(() => void focusStep())
watch(currentStep, () => void focusStep())
watch(
  currentStep,
  (step) => {
    if (!props.chapterId) return
    AnalyticsService.captureEvent(EVENTS.NTHS_ORIENTATION_STEP_STARTED, {
      step,
      chapterId: props.chapterId,
      replay: props.replay,
    })
  },
  { immediate: true }
)
const answers = ref<Record<string, string>>(saved?.answers ?? {})
const tutorCount = ref(saved?.tutorCount ?? 3)
const safetyAnswers = ref<string[]>(saved?.safetyAnswers ?? [])
const safetyChecked = ref(saved?.safetyChecked ?? false)
const conductAgreed = ref(saved?.conductAgreed ?? false)
const recruitName = ref(saved?.recruitName ?? '')
const recruitReason = ref(saved?.recruitReason ?? '')
watch(
  [
    currentStep,
    answers,
    tutorCount,
    safetyAnswers,
    safetyChecked,
    conductAgreed,
    recruitName,
    recruitReason,
  ],
  () => {
    if (!props.progressGroupId || !props.progressUserId) return
    saveOrientationProgress(props.progressGroupId, props.progressUserId, {
      currentStep: currentStep.value,
      answers: answers.value,
      tutorCount: tutorCount.value,
      safetyAnswers: safetyAnswers.value,
      safetyChecked: safetyChecked.value,
      conductAgreed: conductAgreed.value,
      recruitName: recruitName.value,
      recruitReason: recruitReason.value,
    })
  },
  { deep: true }
)
const title = computed(
  () =>
    [
      'President orientation',
      "What's a President's role?",
      'What makes your chapter official?',
      'How to recruit and meet safely',
      'How you can recruit for your chapter?',
      'Where can you find help for NTHS?',
    ][currentStep.value - 1]
)
const canGoNext = computed(
  () =>
    currentStep.value === 1 ||
    (currentStep.value === 2 && Object.keys(answers.value).length === 5) ||
    currentStep.value === 3 ||
    currentStep.value === 5 ||
    currentStep.value === 6 ||
    (currentStep.value === 4 &&
      safetyChecked.value &&
      conductAgreed.value &&
      safetyAnswers.value.length === 4 &&
      ['school', 'friends', 'nearby', 'friend'].every((id) =>
        safetyAnswers.value.includes(id)
      ))
)
function goBack() {
  if (currentStep.value === 1) emit('back')
  else currentStep.value--
}
function goNext() {
  if (currentStep.value === 6) {
    emit('finish')
    return
  }
  if (props.chapterId) {
    AnalyticsService.captureEvent(EVENTS.NTHS_ORIENTATION_STEP_COMPLETED, {
      step: currentStep.value,
      chapterId: props.chapterId,
      replay: props.replay,
    })
  }
  currentStep.value++
}
</script>

<template>
  <div class="orientation-layout">
    <div class="orientation">
      <div class="step-heading">
        <h1 ref="stepHeading" tabindex="-1">{{ title }}</h1>
        <div class="steps" role="img" :aria-label="`Step ${currentStep} of 6`">
          <span
            v-for="step in 6"
            :key="step"
            class="step"
            :class="{
              current: step === currentStep,
              completed: step < currentStep,
            }"
            aria-hidden="true"
            >{{ step < currentStep ? '✓' : step }}</span
          >
        </div>
      </div>
      <PresidentOrientation v-if="currentStep === 1" />
      <PresidentRole v-else-if="currentStep === 2" v-model="answers" />
      <ChapterRequirements v-else-if="currentStep === 3" v-model="tutorCount" />
      <RecruitmentSafety
        v-else-if="currentStep === 4"
        v-model:answers="safetyAnswers"
        v-model:checked="safetyChecked"
        v-model:agreed="conductAgreed"
      />
      <RecruitmentGuide
        v-else-if="currentStep === 5"
        v-model:name="recruitName"
        v-model:reason="recruitReason"
      />
      <OrientationResources v-else />
      <p v-if="saveError" role="alert">
        We couldn't save your completion. Please try again.
      </p>
      <div class="actions">
        <LargeButton
          variant="secondary"
          :show-arrow="false"
          :disabled="saving"
          @click="goBack"
          >Back</LargeButton
        >
        <LargeButton
          variant="primary-blue"
          :show-arrow="false"
          :disabled="!canGoNext || saving"
          @click="goNext"
          >{{
            saving ? 'Saving…' : currentStep === 6 ? 'Finish' : 'Next'
          }}</LargeButton
        >
      </div>
    </div>
    <img class="updog" src="@/assets/updog-smiling.svg?url" alt="" />
  </div>
</template>

<style scoped lang="scss">
.orientation-layout {
  display: grid;
  grid-template-columns: minmax(0, 760px) 160px;
  align-items: end;
  gap: 24px;
}
.updog {
  display: block;
  width: 160px;
  max-width: 100%;
}
@media (max-width: 1000px) {
  .orientation-layout {
    grid-template-columns: minmax(0, 760px);
  }
  .updog {
    justify-self: end;
  }
}

.orientation {
  max-width: 760px;
}
.step-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
}
h1 {
  @include nths-page-title;
}
.steps {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}
.step {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: 1px solid $c-border-grey;
  border-radius: 50%;
  background: white;
  font-size: 12px;
}
.step.current {
  border-color: $upchieve-green;
  color: $upchieve-green;
}
.step.completed {
  border-color: $upchieve-green;
  color: white;
  background: $upchieve-green;
}
.actions {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-top: 20px;
}
@media (max-width: 420px) {
  .step-heading {
    align-items: flex-start;
    flex-direction: column;
  }
  .actions {
    flex-direction: column;
  }
  .actions :deep(button) {
    width: 100%;
  }
}
</style>
