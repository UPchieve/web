<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useStore } from 'vuex'
import Modal from '@/components/Modal.vue'
import VerificationForm from '@/components/Verification/VerificationForm.vue'
import AnalyticsService from '@/services/AnalyticsService'
import { VERIFICATION_METHOD, EVENTS } from '@/consts'

const props = defineProps<{
  phoneOrEmailToVerify: string
  verificationMethod: VERIFICATION_METHOD
  closeModal: (isSuccess: boolean) => void
}>()

const store = useStore()
const user = computed(() => store.state.user.user)

const verificationComplete = ref(false)

const isSms = computed(
  () => props.verificationMethod === VERIFICATION_METHOD.SMS
)
const verificationMethodText = computed(() =>
  isSms.value ? 'phone number' : 'email'
)
const verificationTarget = computed(() => ({
  sendTo: props.phoneOrEmailToVerify,
  verificationMethod: props.verificationMethod,
}))
const isNewPhoneOrEmail = computed(() => {
  const current = isSms.value ? user.value.phone : user.value.email
  return props.phoneOrEmailToVerify !== current
})

onMounted(() => {
  AnalyticsService.captureEvent(EVENTS.VERIFICATION_MODAL_OPENED, {
    verificationMethod: props.verificationMethod,
    userId: user.value.id,
  })
})

async function onVerified({ sendTo }: { sendTo: string }) {
  if (isNewPhoneOrEmail.value) {
    AnalyticsService.captureEvent(
      isSms.value ? EVENTS.PHONE_NUMBER_UPDATED : EVENTS.EMAIL_UPDATED
    )
  }
  const updates = isSms.value
    ? { phoneVerified: true, phone: sendTo }
    : { emailVerified: true, email: sendTo }
  await store.dispatch('user/addToUser', updates)
  verificationComplete.value = true
}
</script>

<template>
  <Modal :closeModal="() => closeModal(verificationComplete)">
    <div v-if="!verificationComplete" data-testid="verification-body">
      <VerificationForm :target="verificationTarget" :on-verified="onVerified">
        <template #intro>
          <p
            v-if="isNewPhoneOrEmail"
            class="uc-form-text"
            data-testid="phone-or-email-changed-message"
          >
            Before we can save your new {{ verificationMethodText }}, we need to
            verify it.
          </p>
        </template>
        <template #secondary-action>
          <button
            class="uc-form-button-secondary"
            id="cancel-btn"
            @click="() => closeModal(verificationComplete)"
            type="button"
          >
            Cancel
          </button>
        </template>
      </VerificationForm>
    </div>

    <div v-if="verificationComplete">
      <p class="uc-form-text">
        Your {{ verificationMethodText }} has been verified!
      </p>
      <button
        class="uc-form-button"
        @click="() => closeModal(verificationComplete)"
        type="button"
      >
        Close
      </button>
    </div>
  </Modal>
</template>

<style lang="scss" scoped>
:deep(.uc-form-element) {
  text-align: initial;
}

.uc-form-button-secondary {
  width: 100%;
}
</style>
