<template>
  <div id="verification-method-selector__container">
    <fieldset
      v-if="!isForceSmsVerificationEnabled"
      data-testid="fieldset-verification-options"
    >
      <legend>How would you like to receive your verification code?</legend>
      <div class="radio-options">
        <div id="email-radio" class="radio-option">
          <input
            type="radio"
            id="email-option"
            data-testid="email-radio-option"
            name="verification-method"
            :value="VERIFICATION_METHOD.EMAIL"
            v-model="verificationInputs.method"
          />
          <label for="email-option">
            By email (<span class="ph-mask"
              ><strong>{{ email }}</strong></span
            >)
          </label>
        </div>
        <div id="sms-radio" class="radio-option">
          <input
            type="radio"
            id="sms-option"
            data-testid="sms-radio-option"
            name="verification-method"
            :value="VERIFICATION_METHOD.SMS"
            v-model="verificationInputs.method"
          />
          <label for="sms-option">
            By text message<span v-if="phone">
              (<span class="ph-mask"
                ><strong>{{ phone }}</strong></span
              >)</span
            >
          </label>
        </div>
      </div>
    </fieldset>
    <p v-else-if="phone" data-testid="forced-sms-destination">
      We'll text your verification code to
      <span class="ph-mask"
        ><strong>{{ phone }}</strong></span
      >.
    </p>
    <div
      id="phone-number-input-container"
      data-testid="phone-number-input-container"
      v-if="
        !phone &&
        (verificationInputs.method === VERIFICATION_METHOD.SMS ||
          isForceSmsVerificationEnabled)
      "
    >
      <label for="phone-number-input">Enter your phone number</label>
      <maz-phone-number-input
        id="phone-number-input"
        class="ph-mask"
        required="true"
        show-code-on-list
        :model-value="verificationInputs.phoneInputInfo.e164"
        @update="handlePhoneUpdate"
        :country-code="showNationalPhoneNumbersOnly ? 'US' : undefined"
        :only-countries="
          showNationalPhoneNumbersOnly
            ? NATIONAL_PHONE_COUNTRY_CODES
            : undefined
        "
        :no-search="showNationalPhoneNumbersOnly ? true : false"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import MazPhoneNumberInput, {
  type Results,
} from 'maz-ui/components/MazPhoneNumberInput'
import { useUserStore } from '@/stores/user'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { NATIONAL_PHONE_COUNTRY_CODES, VERIFICATION_METHOD } from '@/consts'

export type VerificationInputs = {
  method: VERIFICATION_METHOD
  phoneInputInfo: Partial<Results>
}

const props = withDefaults(
  defineProps<{
    email: string
    phone?: string
    modelValue: VerificationInputs
  }>(),
  { phone: '' }
)

const emit = defineEmits<{
  'update:modelValue': [value: VerificationInputs]
}>()

const { isForceSmsVerificationEnabled } = storeToRefs(useFeatureFlagsStore())
const { showNationalPhoneNumbersOnly } = storeToRefs(useUserStore())

const verificationInputs = ref<VerificationInputs>({ ...props.modelValue })

function handlePhoneUpdate(phoneInputInfo: Results) {
  verificationInputs.value = {
    ...verificationInputs.value,
    method: VERIFICATION_METHOD.SMS,
    phoneInputInfo,
  }
}

watch(
  verificationInputs,
  (newVal) => {
    emit('update:modelValue', newVal)
  },
  { deep: true }
)

watch(
  isForceSmsVerificationEnabled,
  (isEnabled) => {
    if (isEnabled) {
      verificationInputs.value.method = VERIFICATION_METHOD.SMS
    }
  },
  { immediate: true }
)
</script>

<style lang="scss" scoped>
#verification-method-selector__container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

#phone-number-input-container {
  margin-left: 16px;
}

.radio-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 16px;
}

.radio-option {
  display: flex;
  flex-direction: row;
  gap: 8px;

  label {
    margin-bottom: unset;
  }
}
.ph-mask {
  width: 100%;
  :deep(.m-input-wrapper) {
    width: 100%;
  }
}
</style>
