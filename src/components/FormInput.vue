<template>
  <TextField
    :id="name"
    :name="name"
    :placeholder="placeholder"
    :data-testid="testid"
    :type="type"
    :model-value="textFieldValue"
    @update:model-value="$emit('update:modelValue', String($event))"
    @blur="onBlur"
    :required="isRequired"
    :max="maxValue"
    :min="minValue"
    :disabled="readOnly"
    :label="label"
    :error-message="errorMessage"
  >
    <template v-if="$slots.label" #label><slot name="label" /></template>
  </TextField>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import useVuelidate, {
  type BaseValidation,
  type ValidationRule,
} from '@vuelidate/core'
import {
  helpers,
  maxLength as maxLengthRule,
  minLength as minLengthRule,
  requiredIf,
  minValue as minValueRule,
  maxValue as maxValueRule,
} from '@vuelidate/validators'
import AnalyticsService from '@/services/AnalyticsService'
import TextField from '@/components/PresentationComponents/TextField.vue'

const props = withDefaults(
  defineProps<{
    blurEvent?: string
    blurEventProperties?: Record<string, unknown>
    isRequired?: boolean
    label?: string
    maxValue?: number
    minValue?: number
    maxLength?: number
    minLength?: number
    name?: string
    placeholder?: string
    testid?: string
    type?: string
    modelValue?: string | number
    readOnly?: boolean
    customError?: string
    // A page-level Vuelidate field (e.g. `v$.formData.firstName`). When given,
    // it replaces FormInput's own rules: its errors are shown and it is touched
    // on blur, so the field is only validated once.
    validation?: BaseValidation
  }>(),
  {
    blurEventProperties: () => ({}),
    isRequired: true,
    testid: '',
    type: 'text',
    modelValue: '',
    readOnly: false,
    customError: '',
  }
)

defineEmits<{
  'update:modelValue': [value: string]
}>()

const hasEnteredText = ref(false)

const rules = computed(() => {
  if (props.validation) return {}

  const textValidations: Record<string, ValidationRule> = {
    required: helpers.withMessage('Required', requiredIf(props.isRequired)),
  }

  if (props.minLength) {
    textValidations.minLength = helpers.withMessage(
      `Must be at least ${props.minLength} characters long`,
      minLengthRule(props.minLength)
    )
  }
  if (props.maxLength) {
    textValidations.maxLength = helpers.withMessage(
      `Must be no more than ${props.maxLength} characters`,
      maxLengthRule(props.maxLength)
    )
  }

  if (props.minValue && props.type === 'number')
    textValidations.minValue = helpers.withMessage(
      `Must be ${props.minValue} or greater`,
      minValueRule(props.minValue)
    )

  if (props.maxValue && props.type === 'number')
    textValidations.maxValue = helpers.withMessage(
      `Must be ${props.maxValue} or smaller`,
      maxValueRule(props.maxValue)
    )

  return {
    modelValue: textValidations,
  }
})

const v$ = useVuelidate(rules, props)

const errorMessage = computed(() => {
  if (props.customError) return props.customError
  if (props.validation) {
    return props.validation.$errors.map((e) => e.$message).join(', ')
  }
  return v$.value.$error
    ? v$.value.$errors.map((e) => e.$message).join(', ')
    : ''
})

// v-model casts number inputs to number, but we want to emit strings here
// if the value is a number, then we want to stringify it
const textFieldValue = computed(() => {
  if (props.type !== 'number') return props.modelValue
  const num = parseFloat(String(props.modelValue))
  return isNaN(num) ? props.modelValue : num
})

function onBlur() {
  const field = props.validation ?? v$.value.modelValue
  field?.$touch()
  if (props.modelValue && !hasEnteredText.value && props.blurEvent) {
    AnalyticsService.captureEvent(props.blurEvent, props.blurEventProperties)
    hasEnteredText.value = true
  }
}
</script>
