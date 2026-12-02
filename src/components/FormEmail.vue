<template>
  <TextField
    :id="name"
    :name="name"
    type="email"
    :placeholder="placeholder"
    :data-testid="testid"
    :model-value="modelValue"
    @update:model-value="emit('update:modelValue', String($event))"
    @blur="onBlur"
    :required="isRequired"
    :autofocus="isAutofocused"
    :label="label"
    :metadata="metadata"
    :error-message="hasValidationError() ? getValidationErrors() : ''"
  />
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useVuelidate } from '@vuelidate/core'
import { helpers, requiredIf, email } from '@vuelidate/validators'
import AnalyticsService from '@/services/AnalyticsService'
import TextField from '@/components/PresentationComponents/TextField.vue'

const props = withDefaults(
  defineProps<{
    isRequired?: boolean
    isAutofocused?: boolean
    label?: string
    name?: string
    placeholder?: string
    blurEvent?: string
    testid?: string
    modelValue?: string
    metadata?: string
  }>(),
  {
    isRequired: true,
    isAutofocused: false,
    label: 'Email',
    name: 'email',
    placeholder: 'What is your email?',
    testid: '',
    modelValue: '',
    metadata: '',
  }
)

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const hasEnteredEmail = ref(false)

const rules = computed(() => ({
  modelValue: {
    required: helpers.withMessage('Required', requiredIf(props.isRequired)),
    email: helpers.withMessage('Not a valid email address', email),
  },
}))

const v$ = useVuelidate(rules, props)

function hasValidationError() {
  return v$.value.$error
}
function getValidationErrors() {
  return v$.value.$errors.map((e) => e.$message).join(', ')
}

function onBlur() {
  v$.value.modelValue.$touch()
  if (props.modelValue && !hasEnteredEmail.value && props.blurEvent) {
    AnalyticsService.captureEvent(props.blurEvent)
    hasEnteredEmail.value = true
  }
}
</script>
