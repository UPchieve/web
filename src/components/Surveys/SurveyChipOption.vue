<template>
  <chip
    @click="handleChipClick"
    class="issue-reason"
    :class="{ 'selected-chip': isSelected }"
    :chipContent="label"
  />
</template>

<script setup lang="ts">
import Chip from '@/components/Chip.vue'

const props = withDefaults(
  defineProps<{
    label?: string
    isSelected?: boolean
    responseId: number
    questionId: number
  }>(),
  {
    label: '',
    isSelected: false,
  }
)

const emit = defineEmits<{
  'chip-click': [questionId: number, responseId: number]
}>()

function handleChipClick() {
  emit('chip-click', props.questionId, props.responseId)
}
</script>

<style lang="scss" scoped>
.issue-reason {
  color: black;
  border-color: $c-border-grey;
  font-size: 14px;
  white-space: nowrap;
  cursor: pointer;
}
.selected-chip {
  border-color: $c-accent;
  background-color: $selected-green;
  color: $upchieve-green;
}
</style>
