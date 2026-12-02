<template>
  <div>
    <input
      @input="handleRadioSelection"
      type="radio"
      tabindex="-1"
      :id="id"
      :value="radioValue"
      :name="String(name)"
      :checked="checked"
      :disabled="readOnly"
    />

    <label :for="id" tabindex="0">
      <span>{{ label }}</span>

      <input
        v-if="showOpenResponse"
        type="text"
        tabindex="-1"
        @input="handleOpenResponse"
        :disabled="isOpenResponseDisabled || readOnly"
        :value="openResponseValue"
        :placeholder="isOpenResponseDisabled || readOnly ? '' : placeholder"
        autocomplete="off"
      />
    </label>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    id: string
    radioValue: number
    name: number
    checked: boolean
    label: string
    questionId: number
    responseId: number
    isOpenResponseDisabled?: boolean
    openResponseValue?: string
    placeholder?: string
    readOnly?: boolean
  }>(),
  {
    isOpenResponseDisabled: true,
    openResponseValue: '',
    placeholder: '',
    readOnly: false,
  }
)

const emit = defineEmits<{
  'survey-radio-input': [
    questionId: number,
    responseId: number,
    response: string,
  ]
}>()

const showOpenResponse = computed(() => props.label === 'Other')

function handleRadioSelection() {
  emit('survey-radio-input', props.questionId, props.responseId, '')
}

function handleOpenResponse(event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return
  emit(
    'survey-radio-input',
    props.questionId,
    props.responseId,
    event.target.value
  )
}
</script>

<style lang="scss" scoped>
label {
  @include flex-container(row, flex-start, center);
  @include font-category('helper-text');
  font-weight: 400;

  &:before {
    content: '';
    display: inline-block;
    width: 24px;
    height: 24px;
    min-width: 24px;
    min-height: 24px;
    padding: 3px;
    background-clip: content-box;
    border: 1px solid $border-grey;
    border-radius: 50%;
    margin-right: 0.5em;
  }
}

input[type='radio'] {
  display: none;

  &:checked + label:before {
    border: 6px solid $c-success-green;
  }
}

input[type='text'] {
  margin: 0 0 0 0.6em;
  width: 250px;
  border: 1px solid $border-grey;
  padding: 5px;
  border-radius: 5px;
}
</style>
