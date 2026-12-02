<script lang="ts">
export const RESEND_CODE_COOLDOWN_SECONDS = 30
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useUserStore } from '@/stores/user'
import Loader from '@/components/Loader.vue'
import FormInput from '@/components/FormInput.vue'
import RecaptchaCaption from '@/components/recaptcha/RecaptchaCaption.vue'
import AuthService from '@/services/AuthService'
import AnalyticsService from '@/services/AnalyticsService'
import LoggerService from '@/services/LoggerService'
import { EVENTS, VERIFICATION_METHOD, VERIFICATION_TYPE } from '@/consts'

type VerificationTarget = {
  sendTo: string
  verificationMethod: VERIFICATION_METHOD
  verificationType?: VERIFICATION_TYPE
}

type RequestError = {
  status?: number
  response?: { data?: { err?: string } }
}

const props = withDefaults(
  defineProps<{
    target: VerificationTarget
    // TODO: Remove after backend refactor.
    forSignup?: boolean
    onVerified: (result: {
      method: VERIFICATION_METHOD
      sendTo: string
    }) => void | Promise<void>
  }>(),
  { forSignup: false }
)

const emit = defineEmits<{
  'send-failed': [error: string]
}>()

const userStore = useUserStore()
const user = computed(() => userStore.user)

const verificationCode = ref('')
const hasSentCode = ref(false)
const canContinue = ref(true)
const isSubmitting = ref(false)
const loadingMessage = ref('')
const error = ref('')
const resendCooldownSecondsRemaining = ref(0)
let resendCooldownInterval: ReturnType<typeof setInterval> | undefined

const method = computed(() => props.target.verificationMethod)
const sendTo = computed(() => props.target.sendTo)
const methodText = computed(() =>
  method.value === VERIFICATION_METHOD.SMS ? 'phone number' : 'email'
)
const isResendCooldownActive = computed(
  () => resendCooldownSecondsRemaining.value > 0
)
const isResendDisabled = computed(
  () => isSubmitting.value || isResendCooldownActive.value
)
const resendButtonText = computed(() =>
  isResendCooldownActive.value
    ? `Resend code in ${resendCooldownSecondsRemaining.value}s`
    : 'Resend code'
)
const isValidVerificationCode = computed(() =>
  /^\d{6}$/.test(verificationCode.value)
)
const verificationTarget = computed(() => ({
  sendTo: sendTo.value,
  verificationMethod: method.value,
  ...(props.target.verificationType && {
    verificationType: props.target.verificationType,
  }),
}))

onMounted(() => {
  sendCode()
})

onBeforeUnmount(() => {
  stopResendCooldown()
})

async function sendCode() {
  if (isSubmitting.value || isResendCooldownActive.value) return
  error.value = ''
  isSubmitting.value = true
  loadingMessage.value = 'Sending a verification code. Please wait...'
  try {
    await AuthService.initiateVerification({
      ...verificationTarget.value,
      userId: user.value.id,
      firstName: user.value.firstName,
    })
    AnalyticsService.captureEvent(
      hasSentCode.value
        ? EVENTS.VERIFICATION_CODE_RESENT
        : EVENTS.VERIFICATION_CODE_SENT,
      { verificationMethod: method.value }
    )
    hasSentCode.value = true
  } catch (err) {
    handleRequestError(err as RequestError)
    if (!hasSentCode.value) {
      canContinue.value = false
      emit('send-failed', error.value)
    }
  } finally {
    startResendCooldown()
    isSubmitting.value = false
    loadingMessage.value = ''
  }
}

async function confirmVerificationCode() {
  if (isSubmitting.value) return
  error.value = ''

  if (!isValidVerificationCode.value) {
    error.value = 'Please enter a 6-digit verification code'
    return
  }

  isSubmitting.value = true
  loadingMessage.value = 'Verifying your code. Please wait...'
  try {
    if (await requestConfirmation()) {
      await completeVerification()
    }
  } finally {
    isSubmitting.value = false
    loadingMessage.value = ''
  }
}

async function requestConfirmation(): Promise<boolean> {
  try {
    const {
      data: { success },
    } = await AuthService.confirmVerification({
      ...verificationTarget.value,
      verificationCode: verificationCode.value,
      forSignup: props.forSignup,
      userId: user.value.id,
    })
    if (!success) {
      error.value =
        'Please enter the most recent verification code that was sent to you'
      return false
    }
  } catch (err) {
    handleRequestError(err as RequestError)
    return false
  }

  AnalyticsService.captureEvent(EVENTS.VERIFICATION_CODE_CONFIRMED, {
    verificationMethod: method.value,
  })
  AnalyticsService.captureEvent(
    method.value === VERIFICATION_METHOD.SMS
      ? EVENTS.PHONE_NUMBER_VERIFIED
      : EVENTS.EMAIL_VERIFIED
  )
  return true
}

async function completeVerification() {
  canContinue.value = false
  try {
    await props.onVerified({ method: method.value, sendTo: sendTo.value })
  } catch (err) {
    LoggerService.noticeError(err)
    error.value = `Your ${methodText.value} was verified, but we couldn't finish updating your account. Please refresh the page.`
  }
}

function startResendCooldown() {
  stopResendCooldown()
  const expiresAt = Date.now() + RESEND_CODE_COOLDOWN_SECONDS * 1000
  resendCooldownSecondsRemaining.value = RESEND_CODE_COOLDOWN_SECONDS
  resendCooldownInterval = setInterval(() => {
    resendCooldownSecondsRemaining.value = Math.max(
      0,
      Math.ceil((expiresAt - Date.now()) / 1000)
    )
    if (resendCooldownSecondsRemaining.value <= 0) {
      stopResendCooldown()
    }
  }, 1000)
}

function stopResendCooldown() {
  clearInterval(resendCooldownInterval)
  resendCooldownInterval = undefined
  resendCooldownSecondsRemaining.value = 0
}

function handleRequestError(err: RequestError) {
  error.value =
    err?.response?.data?.err ??
    'Sorry, looks like something went wrong. Please try again in a few minutes.'
  if (err?.status !== 422) {
    LoggerService.noticeError(err, err?.response?.data)
  }
}
</script>

<template>
  <div class="verification-form">
    <div class="verification-form__body">
      <div v-if="error" class="alert alert-danger" role="alert">
        {{ error }}
      </div>

      <template v-if="canContinue">
        <slot name="intro" />

        <div>
          <p class="uc-form-text">
            We just sent a verification code to
            <span class="verification-send-to" id="ph-no-capture">{{
              sendTo
            }}</span
            >.
          </p>
          <FormInput
            name="verification-code-field"
            label="Enter your 6-digit verification code"
            placeholder="XXXXXX"
            v-model="verificationCode"
            maxlength="6"
            :is-required="false"
          />
          <p class="uc-form-subtext">
            Did not receive
            {{ method === VERIFICATION_METHOD.SMS ? 'a text' : 'an email' }}?
            <button
              type="button"
              id="resend-btn"
              class="uc-link resend-btn"
              :disabled="isResendDisabled"
              @click.prevent="sendCode"
            >
              {{ resendButtonText }}
            </button>
          </p>
        </div>
      </template>
    </div>

    <div class="buttons-container">
      <button
        v-if="canContinue"
        class="uc-form-button"
        type="submit"
        data-testid="verify-code-btn"
        :disabled="isSubmitting || !isValidVerificationCode"
        @click.prevent="confirmVerificationCode"
      >
        Verify my {{ methodText }}
      </button>

      <slot name="secondary-action" />

      <RecaptchaCaption />
    </div>

    <Loader v-if="isSubmitting" :message="loadingMessage" overlay />
  </div>
</template>

<style lang="scss" scoped>
.verification-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.verification-send-to {
  font-weight: bold;
}

.resend-btn {
  background: none;
  border: none;
  font: inherit;
  padding: 0;

  &:disabled {
    color: $c-secondary-grey;
    cursor: default;
    text-decoration: none;
  }
}

.buttons-container {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
