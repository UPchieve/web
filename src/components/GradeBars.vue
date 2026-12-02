<template>
  <div class="bars">
    <div
      v-for="num in 10"
      class="bar"
      :class="computeBarFilledClass(num)"
      :key="num"
    ></div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

defineOptions({ name: 'GradeBars' })

const props = withDefaults(
  defineProps<{
    grade: number
    minimumGrade?: number
  }>(),
  { minimumGrade: 0 }
)

const numFilledSquares = computed(() => {
  if (props.grade < props.minimumGrade) {
    return 0
  }
  return Math.floor((props.grade - props.minimumGrade) / 10)
})

function computeBarFilledClass(num: number) {
  if (num > numFilledSquares.value) {
    return ''
  }
  return props.grade >= 70 ? 'bar-filled--primary' : 'bar-filled--secondary'
}
</script>

<style lang="scss" scoped>
.bars {
  @include flex-container(row);
}

.bar {
  width: 20%;
  height: 8px;
  margin: 0 0.1em;
  background-color: $c-background-grey;

  &-filled--primary {
    background-color: $c-success-green;
  }

  &-filled--secondary {
    background-color: #edca13;
  }
}
</style>
