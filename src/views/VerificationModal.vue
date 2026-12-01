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
<script>
import Modal from '@/components/Modal.vue'
import { VERIFICATION_METHOD, EVENTS } from '@/consts'
import { mapState } from 'vuex'
import AnalyticsService from '@/services/AnalyticsService'
import VerificationForm from '@/components/Verification/VerificationForm.vue'

export default {
  name: 'verification-modal',
  components: {
    Modal,
    VerificationForm,
  },
  props: {
    phoneOrEmailToVerify: {
      type: String,
      required: true,
    },
    verificationMethod: {
      type: String,
      required: true,
    },
    closeModal: {
      type: Function,
      required: true,
    },
  },
  data() {
    return {
      verificationComplete: false,
    }
  },
  mounted() {
    AnalyticsService.captureEvent(EVENTS.VERIFICATION_MODAL_OPENED, {
      verificationMethod: this.verificationMethod,
      userId: this.user.id,
    })
  },
  computed: {
    ...mapState({
      user: (state) => state.user.user,
    }),
    isSms() {
      return this.verificationMethod === VERIFICATION_METHOD.SMS
    },
    verificationMethodText() {
      return this.isSms ? 'phone number' : 'email'
    },
    verificationTarget() {
      return {
        sendTo: this.phoneOrEmailToVerify,
        verificationMethod: this.verificationMethod,
      }
    },
    isNewPhoneOrEmail() {
      const current = this.isSms ? this.user.phone : this.user.email
      return this.phoneOrEmailToVerify !== current
    },
  },
  methods: {
    async onVerified({ sendTo }) {
      if (this.isNewPhoneOrEmail) {
        AnalyticsService.captureEvent(
          this.isSms ? EVENTS.PHONE_NUMBER_UPDATED : EVENTS.EMAIL_UPDATED
        )
      }
      const updates = this.isSms
        ? { phoneVerified: true, phone: sendTo }
        : { emailVerified: true, email: sendTo }
      await this.$store.dispatch('user/addToUser', updates)
      this.verificationComplete = true
    },
  },
}
</script>

<style lang="scss" scoped>
:deep(.uc-form-element) {
  text-align: initial;
}

.uc-form-button-secondary {
  width: 100%;
}
</style>
