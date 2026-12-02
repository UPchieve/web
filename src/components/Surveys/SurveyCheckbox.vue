<template>
  <FormCheckBox
    :id="id"
    :name="String(name)"
    :value="checkboxValue"
    :label="label"
    :model-value="!!checked"
    :is-required="false"
    variant="secondary"
    @update:model-value="handleCheckboxSelection"
  />
</template>

<script setup lang="ts">
import FormCheckBox from '@/components/FormCheckBox.vue'

const props = defineProps<{
  id: string
  checkboxValue: number
  name: number
  checked: boolean
  label: string
  questionId: number
  responseId: number
}>()

const emit = defineEmits<{
  'survey-checkbox-input': [
    questionId: number,
    responseId: number,
    response: string,
  ]
}>()

function handleCheckboxSelection() {
  emit('survey-checkbox-input', props.questionId, props.responseId, '')
}
</script>

<style lang="scss" scoped>
:deep(.checkbox-label) {
  font-weight: 400;
  font-size: 16px;
}

:deep(input[type='checkbox']) {
  background-color: $upchieve-white;
}
</style>
