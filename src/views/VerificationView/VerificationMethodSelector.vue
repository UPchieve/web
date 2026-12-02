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
        :country-code="showNationalPhoneNumbersOnly ? 'US' : null"
        :only-countries="
          showNationalPhoneNumbersOnly ? NATIONAL_PHONE_COUNTRY_CODES : null
        "
        :no-search="showNationalPhoneNumbersOnly ? true : false"
      />
    </div>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import { mapState as mapPiniaState } from 'pinia'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { NATIONAL_PHONE_COUNTRY_CODES, VERIFICATION_METHOD } from '@/consts'
import MazPhoneNumberInput from 'maz-ui/components/MazPhoneNumberInput'

export default {
  components: {
    MazPhoneNumberInput,
  },
  props: {
    email: {
      type: String,
      required: true,
    },
    phone: {
      type: String,
      default: '',
    },
    modelValue: {
      type: Object,
      required: true,
    },
  },
  emits: ['update:modelValue'],
  data() {
    return {
      verificationInputs: {
        ...this.modelValue,
      },
    }
  },
  methods: {
    handlePhoneUpdate($event) {
      this.verificationInputs = {
        ...this.verificationInputs,
        method: VERIFICATION_METHOD.SMS,
        phoneInputInfo: $event,
      }
    },
  },
  watch: {
    verificationInputs: {
      handler(newVal) {
        this.$emit('update:modelValue', newVal)
      },
      deep: true,
    },
    isForceSmsVerificationEnabled: {
      handler(isEnabled) {
        if (isEnabled) {
          this.verificationInputs.method = VERIFICATION_METHOD.SMS
        }
      },
      immediate: true,
    },
  },
  computed: {
    ...mapPiniaState(useFeatureFlagsStore, ['isForceSmsVerificationEnabled']),
    ...mapGetters({
      showNationalPhoneNumbersOnly: 'user/showNationalPhoneNumbersOnly',
    }),
    VERIFICATION_METHOD() {
      return VERIFICATION_METHOD
    },
    NATIONAL_PHONE_COUNTRY_CODES() {
      return NATIONAL_PHONE_COUNTRY_CODES
    },
  },
}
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
