<template>
  <div class="training">
    <template v-if="!isSmallDevice">
      <h3 class="training__header" v-for="header in headers" :key="header">
        {{ header }}
      </h3>
    </template>

    <template
      v-for="cert in certData"
      :key="`additional-subjects-${cert.displayName}`"
    >
      <div class="training__cert">
        <check-mark :checked="isComplete(cert)" />
        <div class="training__cert-title">
          <span>{{ cert.displayName }}</span>
          <span
            class="training__status"
            :class="{
              'training__status--completed': isComplete(cert),
            }"
            >{{ progressStatus(cert) }}</span
          >
        </div>
      </div>

      <div class="training__subjects-unlocked">
        <span
          v-if="isSmallDevice"
          class="training__subjects-unlocked--mobile"
          >{{ certColumnTitle }}</span
        >
        <span
          v-for="subject in cert.subjectsIncluded"
          :key="subject.displayName"
          class="training__subjects-unlocked--subject"
          >{{ subject.displayName }}</span
        >
      </div>
      <div />
      <div class="training__row-border" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useUserStore } from '@/stores/user'
import { useAppStore } from '@/stores/app'
import CheckMark from '@/components/CheckMark.vue'
import type { TrainingRowPublic } from '@/types/training'

const props = withDefaults(
  defineProps<{
    headers: string[]
    certData: TrainingRowPublic[]
    trainingCourse?: boolean
    dropDownType?: 'unlocking' | 'computed'
  }>(),
  { dropDownType: 'unlocking' }
)

const { windowWidth } = storeToRefs(useAppStore())
const { user } = storeToRefs(useUserStore())

const isSmallDevice = computed(() => {
  const largeScreenBreakpoint = 992

  return windowWidth.value <= largeScreenBreakpoint
})
const certColumnTitle = computed(() =>
  props.dropDownType === 'computed'
    ? 'Required Certifications:'
    : 'Alternative Certifications:'
)

function isComplete(cert: TrainingRowPublic): boolean {
  if (props.dropDownType === 'computed')
    return cert.subjectsIncluded.every((subject) =>
      user.value.subjects.includes(subject.key)
    )
  else return user.value.subjects.includes(cert.key)
}

function progressStatus(cert: TrainingRowPublic): string {
  if (isComplete(cert)) return 'Unlocked'
  else return 'Locked'
}
</script>

<style lang="scss" scoped>
a {
  color: inherit;
  text-decoration: none;
  cursor: pointer;
}
</style>
