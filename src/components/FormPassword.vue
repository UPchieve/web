<template>
  <PasswordField
    :id="name"
    :name="name"
    autocomplete="new-password"
    :placeholder="placeholder"
    :data-testid="testid"
    :model-value="modelValue"
    @update:model-value="emit('update:modelValue', String($event))"
    @blur="onBlur"
    :required="isRequired"
    :label="label"
    :error-message="getErrorMessage()"
    :metadata="showPasswordRequirements ? PASSWORD_HINT : undefined"
    :requirements="
      modelValue && showPasswordRequirements ? passwordRequirements : undefined
    "
  />
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useVuelidate, type ValidationRule } from '@vuelidate/core'
import { helpers, requiredIf, minLength } from '@vuelidate/validators'
import AnalyticsService from '@/services/AnalyticsService'
import PasswordField from '@/components/PresentationComponents/PasswordField.vue'

const PASSWORD_REQUIREMENTS = {
  hasEightCharacters: { label: 'At least 8 characters', rule: minLength(8) },
  hasUpperCase: { label: 'One uppercase letter', rule: helpers.regex(/[A-Z]/) },
  hasLowerCase: { label: 'One lowercase letter', rule: helpers.regex(/[a-z]/) },
  hasOneNumber: { label: 'One number', rule: helpers.regex(/[0-9]/) },
}

const PASSWORD_HINT =
  'Must have at least one number, one uppercase letter, one lowercase letter, and be at least 8 characters long.'

const props = withDefaults(
  defineProps<{
    isRequired?: boolean
    label?: string
    name?: string
    placeholder?: string
    blurEvent?: string
    testid?: string
    modelValue?: string
    showPasswordRequirements?: boolean
  }>(),
  {
    isRequired: true,
    label: 'Password',
    name: 'password',
    placeholder: 'Password',
    testid: '',
    modelValue: '',
    showPasswordRequirements: true,
  }
)

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const hasEnteredPassword = ref(false)

const rules = computed(() => {
  const passwordValidations: Record<string, ValidationRule> = {
    required: helpers.withMessage('Required', requiredIf(props.isRequired)),
  }

  if (props.showPasswordRequirements) {
    for (const [key, { rule }] of Object.entries(PASSWORD_REQUIREMENTS)) {
      passwordValidations[key] = rule
    }
  }

  return { modelValue: passwordValidations }
})

const v$ = useVuelidate(rules, props)

const passwordRequirements = computed(() =>
  Object.entries(PASSWORD_REQUIREMENTS).map(([key, { label }]) => ({
    label,
    hasBeenMet: !v$.value.modelValue[key].$invalid,
  }))
)

function getErrorMessage() {
  const errors = v$.value.modelValue.$errors
  if (!errors.length) return ''
  return (
    errors.find((e) => e.$validator === 'required')?.$message ??
    "Doesn't meet requirements"
  )
}

function onBlur() {
  v$.value.modelValue.$touch()
  if (props.modelValue && !hasEnteredPassword.value && props.blurEvent) {
    AnalyticsService.captureEvent(props.blurEvent)
    hasEnteredPassword.value = true
  }
}
</script>
