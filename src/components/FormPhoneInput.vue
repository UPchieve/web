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
        data-testid="form-phone-input-error"
      >
        {{ getValidationErrors(customError) }}
      </div>
    </div>
    <maz-phone-number-input
      :id="name"
      :data-testid="testid"
      class="phone-input"
      :class="{
        'phone-input-invalid': hasValidationError(customError),
      }"
      :model-value="modelValue"
      @update:model-value="emit('update:modelValue', $event)"
      @update="onPhoneUpdate"
      @blur="onBlur"
      show-code-on-list
      :disabled="readOnly"
    />
    <p v-if="subtext" class="uc-form-subtext">
      {{ subtext }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useVuelidate } from '@vuelidate/core'
import { helpers, requiredIf } from '@vuelidate/validators'
import MazPhoneNumberInput, {
  type Results,
} from 'maz-ui/components/MazPhoneNumberInput'
import AnalyticsService from '@/services/AnalyticsService'

const props = withDefaults(
  defineProps<{
    blurEvent?: string
    isRequired?: boolean
    label?: string
    name?: string
    testid?: string
    modelValue?: string
    readOnly?: boolean
    customError?: string
    subtext?: string
  }>(),
  {
    isRequired: true,
    testid: '',
    modelValue: '',
    readOnly: false,
    customError: '',
    subtext: '',
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: string | null | undefined]
  update: [phoneData: Results]
}>()

const hasEnteredText = ref(false)
const phoneData = ref<Results | null>(null)

const rules = computed(() => ({
  modelValue: {
    required: helpers.withMessage('Required', requiredIf(props.isRequired)),
    validPhone: helpers.withMessage(
      'Please enter a valid phone number',
      (value: string) => {
        if (!props.isRequired && !value) return true
        return phoneData.value?.isValid || false
      }
    ),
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

function onPhoneUpdate(data: Results) {
  phoneData.value = data
  emit('update', data)
  // Trigger validation when phone data updates
  if (v$.value.modelValue.$dirty) {
    v$.value.modelValue.$touch()
  }
}

function onBlur() {
  v$.value.modelValue.$touch()
  if (props.modelValue && !hasEnteredText.value && props.blurEvent) {
    AnalyticsService.captureEvent(props.blurEvent)
    hasEnteredText.value = true
  }
}
</script>

<style lang="scss">
.m-input-wrapper {
  width: 100%;
}
</style>
<style lang="scss" scoped>
.m-input-wrapper {
  width: 100%;
}
.phone-input {
  margin: 10px 0 2px;
  width: 100%;
  :deep(.m-input-wrapper) {
    width: 100%;
  }
}
</style>
