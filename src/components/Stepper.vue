<template>
  <div class="stepper">
    <div
      class="step"
      v-for="numStep of totalSteps"
      :key="`step-${numStep}`"
      :class="numStep == totalSteps && 'step--last-step'"
    >
      <div
        class="circle-container"
        :title="stepNames ? stepNames[numStep - 1] : ''"
      >
        <div class="circle" :class="circleStepStatus(numStep)">
          <check-mark class="check-mark" v-if="currentStep > numStep" />
          <span v-else class="step-display" :class="checkMarkStatus(numStep)">{{
            numStep
          }}</span>
        </div>
      </div>
      <div
        v-if="numStep < totalSteps"
        class="progress-bar"
        :class="progressBarStatus(numStep)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import CheckMark from '@/assets/check.svg'

const props = defineProps<{
  totalSteps: number
  currentStep: number
  stepNames?: string[]
}>()

function circleStepStatus(numStep: number) {
  if (numStep < props.currentStep) return 'circle--complete'
  if (numStep > props.currentStep) return 'circle--not-started'
  return ''
}

function checkMarkStatus(numStep: number) {
  if (numStep > props.currentStep) return 'step-display--not-started'
  return ''
}

function progressBarStatus(numStep: number) {
  if (numStep < props.currentStep) return 'progress-bar--complete'
  return ''
}
</script>

<style lang="scss" scoped>
.stepper {
  @include flex-container(row, space-between, center);
}

.step {
  @include flex-container(row, initial, center);
  flex-grow: 1;

  &--last-step {
    flex-shrink: 1;
    flex-grow: 0;
  }

  &-display {
    width: 50%;
    cursor: default;
    color: $c-success-green;
    font-weight: 500;

    &--not-started {
      color: $border-grey;
    }
  }
}

.circle-container {
  @include flex-container(row, space-between);
}

.circle {
  @include flex-container(row, center, center);
  border-radius: 50%;
  width: 30px;
  height: 30px;
  text-align: center;
  background-color: $selected-green;
  color: $upchieve-white;
  border: 2px solid $c-success-green;

  &--complete {
    background-color: $c-success-green;
  }

  &--not-started {
    border-color: $border-grey;
    background-color: $upchieve-white;
    color: $border-grey;
  }
}

.check-mark {
  width: 50%;

  & path {
    fill: $upchieve-white;
  }
}

.progress-bar {
  height: 2px;
  background-color: $border-grey;
  flex-grow: 1;

  &--complete {
    background-color: $c-success-green;
  }
}
</style>
