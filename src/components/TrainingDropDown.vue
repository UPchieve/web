<template>
  <div class="training">
    <template v-if="!isLargeDevice">
      <h3 class="training__header" v-for="header in headers" :key="header">
        {{ header }}
      </h3>
    </template>

    <div class="training__cert">
      <check-mark :checked="isComplete" />
      <div class="training__cert-title">
        <span>{{ trainingCourseData.name }}</span>
        <span
          class="training__status"
          :class="{
            'training__status--progress': progressStatus === 'In progress',
            'training__status--completed': progressStatus === 'Completed',
          }"
          >{{ progressStatus }}</span
        >
      </div>
    </div>

    <div class="training__progress-bar">
      <div
        class="training__progress-bar--bg"
        :style="{ width: progressBarNumber + '%' }"
      >
        <span
          class="training__progress-bar--number"
          :class="{
            'training__progress-bar--number-center': progressBarNumber < 30,
          }"
          >{{ progressBarNumber }}%</span
        >
      </div>
    </div>

    <div class="action-btns">
      <router-link
        :to="`/training/course/${trainingCourseData.courseKey}`"
        class="action-btns__review-link"
        v-if="isComplete"
      >
        <span class="action-btns__review-link--text">Review</span>
        <arrow-icon class="action-btns__review-link--arrow-icon" />
      </router-link>

      <large-button
        primary
        :showArrow="false"
        :routeTo="
          !isComplete
            ? `/training/course/${trainingCourseData.courseKey}`
            : undefined
        "
        class="action-btns__quiz-btn"
        :disabled="isComplete"
      >
        <span>{{ actionButtonText }}</span>
      </large-button>
    </div>

    <div class="training__row-border" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useAppStore } from '@/stores/app'
import ArrowIcon from '@/assets/arrow.svg'
import CheckMark from '@/components/CheckMark.vue'
import LargeButton from '@/components/LargeButton.vue'
import { getTrainingProgress } from '@/utils/get-training-progress'
import type { UpchieveTrainingCourse } from '@/views/TrainingCourseView/types'

const props = defineProps<{
  headers: string[]
  trainingCourseData: UpchieveTrainingCourse
}>()

const { windowWidth } = storeToRefs(useAppStore())

const isComplete = computed(() => props.trainingCourseData.isComplete)
const progressStatus = computed(() => {
  const progress = getTrainingProgress(
    props.trainingCourseData,
    props.trainingCourseData.completedMaterials ?? []
  )
  if (progress === 0) return 'Not started'
  if (isComplete.value) return 'Completed'
  return 'In progress'
})
const progressBarNumber = computed(() =>
  getTrainingProgress(
    props.trainingCourseData,
    props.trainingCourseData.completedMaterials
  )
)
const isLargeDevice = computed(() => {
  const largeScreenBreakpoint = 992

  return windowWidth.value <= largeScreenBreakpoint
})
const actionButtonText = computed(() => {
  if (progressStatus.value === 'Not started') return 'Start course'
  if (progressStatus.value === 'In progress') return 'Resume course'
  return 'Completed'
})
</script>

<style lang="scss" scoped>
a {
  color: inherit;
  text-decoration: none;
  cursor: pointer;
}

.alert-icon {
  margin-left: 0.5em;
}
</style>
