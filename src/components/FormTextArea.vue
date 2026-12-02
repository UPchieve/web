<script setup lang="ts">
import { ref, computed } from 'vue'
import { useVuelidate } from '@vuelidate/core'
import {
  helpers,
  maxLength as maxLengthV,
  minLength as minLengthV,
  requiredIf,
} from '@vuelidate/validators'
import AnalyticsService from '@/services/AnalyticsService'

const props = withDefaults(
  defineProps<{
    cols?: number
    rows?: number
    blurEvent?: string
    blurEventProperties?: Record<string, unknown>
    isRequired?: boolean
    label?: string
    maxLength?: number
    minLength?: number
    name?: string
    placeholder?: string
    testid?: string
    modelValue?: string | number
    readOnly?: boolean
    customError?: string
  }>(),
  {
    cols: 10,
    rows: 10,
    blurEventProperties: () => ({}),
    isRequired: true,
    testid: '',
    modelValue: '',
    readOnly: false,
    customError: '',
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const hasEnteredText = ref(false)

const rules = computed(() => ({
  modelValue: {
    required: helpers.withMessage('Required', requiredIf(props.isRequired)),
    ...(props.minLength
      ? {
          minLength: helpers.withMessage(
            `Must be at least ${props.minLength} characters long`,
            minLengthV(props.minLength)
          ),
        }
      : {}),
    ...(props.maxLength
      ? {
          maxLength: helpers.withMessage(
            `Must be no more than ${props.maxLength} characters`,
            maxLengthV(props.maxLength)
          ),
        }
      : {}),
  },
}))

const v$ = useVuelidate(rules, props)

function hasValidationError(customError = '') {
  return !!customError || v$.value.$error
}
function getValidationErrors(customError = '') {
  if (customError) return customError
  return v$.value.$errors.map((e) => e.$message).join(', ')
}

function onInput(event: Event) {
  if (event.target instanceof HTMLTextAreaElement) {
    emit('update:modelValue', event.target.value)
  }
}

function onBlur() {
  v$.value.modelValue.$touch()
  if (props.modelValue && !hasEnteredText.value && props.blurEvent) {
    AnalyticsService.captureEvent(props.blurEvent, props.blurEventProperties)
    hasEnteredText.value = true
  }
}
</script>

<template>
  <div class="uc-form-element w-full">
    <div class="uc-row justify-between">
      <label
        :for="name"
        :class="{
          error: hasValidationError(customError),
        }"
        >{{ label }}</label
      >
      <div
        v-if="hasValidationError(customError)"
        class="error-caption"
        data-testid="form-text-area-error"
      >
        {{ getValidationErrors(customError) }}
      </div>
    </div>
    <textarea
      :cols="cols"
      :rows="rows"
      :id="name"
      :name="name"
      :data-testid="testid"
      autocomplete="off"
      class="uc-form-textarea"
      :class="{
        'uc-form-textarea-invalid': hasValidationError(customError),
      }"
      :placeholder="placeholder"
      :value="modelValue"
      @input="onInput"
      @blur="onBlur"
      :required="isRequired"
      :disabled="readOnly"
      v-bind="$attrs"
    />
  </div>
</template>

<style lang="scss" scoped>
.uc-form-textarea {
  border: 1px solid $border-grey;
  border-radius: 4px;
  box-shadow: none;
  box-sizing: border-box;
  padding: 11px 13px;

  &:focus {
    outline: 1px solid $c-information-blue;
  }

  &-invalid {
    outline: 1px solid $c-error-red;
  }

  &::placeholder {
    color: $c-banned-grey;
  }
}
</style>
