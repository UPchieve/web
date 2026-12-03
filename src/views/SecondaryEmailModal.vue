<script lang="ts" setup>
import FormEmail from '@/components/FormEmail.vue'
import Modal from '@/components/Modal.vue'
import { computed, onBeforeUnmount, onMounted, onUnmounted, ref } from 'vue'
import CrossIcon from '@/assets/cross.svg'
import RecaptchaCaption from '@/components/recaptcha/RecaptchaCaption.vue'
import VerificationForm from '@/components/Verification/VerificationForm.vue'
import { useUserStore } from '@/stores/user'
import { EVENTS, VERIFICATION_METHOD, VERIFICATION_TYPE } from '@/consts'
import isEmail from 'validator/lib/isEmail'
import AnalyticsService from '@/services/AnalyticsService'

const props = defineProps<{
  showPermanentDismissOption?: boolean
}>()

const userStore = useUserStore()
const secondaryEmail = ref<string>('')
const emit = defineEmits<{
  (e: 'dismissed', complete: { isComplete: boolean; email?: string }): void
  (e: 'completed', secondaryEmail: string): void
  (e: 'permanentlyDismissed'): void
}>()
type FormStep = 'enter_email' | 'enter_code' | 'complete'
const formStep = ref<FormStep>('enter_email')
const errorMessage = ref<string>('')

const verificationTarget = computed(() => ({
  sendTo: secondaryEmail.value,
  verificationMethod: VERIFICATION_METHOD.EMAIL,
  verificationType: VERIFICATION_TYPE.EMAIL_FOR_PROXY_EMAIL,
}))

onBeforeUnmount(() => {
  if (formStep.value === 'complete') emit('completed', secondaryEmail.value)
})

function goToCodeStep() {
  if (!isValidEmail.value) return
  errorMessage.value = ''
  // VerificationForm sends the code once it mounts on the code step.
  formStep.value = 'enter_code'
}

function handleSendFailed(sendError: string) {
  errorMessage.value = sendError
  formStep.value = 'enter_email'
}

function handleVerified() {
  AnalyticsService.captureEvent(EVENTS.SECONDARY_EMAIL_VERIFIED)
  formStep.value = 'complete'
}

const headingText = computed(() => {
  if (formStep.value === 'complete') {
    return 'Your email address has been verified!'
  }
  return 'Add a secondary email'
})

const isValidEmail = computed(() => {
  return isEmail(secondaryEmail.value)
})

onMounted(() => {
  AnalyticsService.captureEvent(EVENTS.SECONDARY_EMAIL_OPENED_MODAL)
})
onUnmounted(() => {
  AnalyticsService.captureEvent(EVENTS.SECONDARY_EMAIL_CLOSED_MODAL)
})

const message = computed((): { main: string; sub?: string } => {
  const firstName = userStore.firstName
  return {
    main: `📣 Hey ${firstName}! Add your personal email now so that you can stay in the loop about internships, volunteer opportunities, and the UPchieve community.`,
    sub: userStore.user.email.endsWith('.edu')
      ? 'Please be sure to add a secondary email ASAP if you are using a school email!'
      : undefined,
  }
})

const onPermanentlyDismissed = () => {
  AnalyticsService.captureEvent(
    EVENTS.SECONDARY_EMAIL_PERMANENTLY_DISMISSED_MODAL
  )
  emit('permanentlyDismissed')
  emit('dismissed', { isComplete: false })
}
</script>

<template>
  <Modal>
    <div class="header">
      <div class="uc-form-header header-text">{{ headingText }}</div>
      <CrossIcon
        class="dismiss-button"
        @click="
          emit('dismissed', {
            isComplete: formStep === 'complete',
            email: secondaryEmail,
          })
        "
      />
    </div>
    <div class="content flex-col">
      <div
        v-if="errorMessage"
        class="alert alert-danger"
        data-testid="secondary-email-error"
      >
        {{ errorMessage }}
      </div>
      <div class="message" v-if="formStep === 'enter_email'">
        <span>{{ message.main }}</span>
        <span class="sub-message" v-if="message?.sub">{{ message?.sub }}</span>
      </div>

      <form
        v-if="formStep === 'enter_email'"
        data-testid="secondary-email-form"
        autocomplete="off"
        @submit.prevent="goToCodeStep"
      >
        <FormEmail
          :is-required="true"
          :is-autofocused="true"
          label="Secondary email"
          name="secondaryEmail"
          v-model="secondaryEmail"
          @change="
            () =>
              AnalyticsService.captureEvent(
                EVENTS.SECONDARY_EMAIL_ENTERED_EMAIL
              )
          "
        />
        <button
          class="uc-form-button form-button"
          type="submit"
          :disabled="!isValidEmail"
          @click="
            () =>
              AnalyticsService.captureEvent(
                EVENTS.SECONDARY_EMAIL_CLICKED_SEND_CODE
              )
          "
        >
          Send verification code
        </button>
      </form>
      <VerificationForm
        v-else-if="formStep === 'enter_code'"
        :target="verificationTarget"
        :on-verified="handleVerified"
        @send-failed="handleSendFailed"
        @confirm-clicked="
          AnalyticsService.captureEvent(
            EVENTS.SECONDARY_EMAIL_CLICKED_CONFIRM_CODE
          )
        "
      />
      <button
        type="button"
        v-else
        class="uc-form-button"
        @click="
          emit('dismissed', {
            isComplete: formStep === 'complete',
            email: secondaryEmail,
          })
        "
      >
        Close
      </button>
    </div>
    <RecaptchaCaption v-if="formStep === 'enter_email'" />
    <button
      type="button"
      class="permanent-dismiss-button"
      v-if="props.showPermanentDismissOption && formStep !== 'complete'"
      @click="onPermanentlyDismissed"
    >
      Don't show this again
    </button>
  </Modal>
</template>

<style lang="scss" scoped>
.header {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
}

.header-text {
  flex: 1;
}

.dismiss-button {
  width: 20px;
  height: 20px;
  fill: $c-soft-black;
}

.content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.message {
  display: flex;
  flex-direction: column;
  gap: 8px;
  .sub-message {
    font-weight: $font-weight-medium;
  }
}

.permanent-dismiss-button {
  color: $c-information-blue;
}
</style>
