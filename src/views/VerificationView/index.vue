<template>
  <form-page-template>
    <div class="uc-form">
      <VerificationForm
        v-if="target"
        class="verification-view__step"
        :target="target"
        for-signup
        :on-verified="onVerified"
        @send-failed="onSendFailed"
      >
        <template #secondary-action>
          <LargeButton
            class="uc-form-button-secondary"
            @click="logout"
            type="button"
            variant="text"
            :show-arrow="false"
          >
            Logout
          </LargeButton>
        </template>
      </VerificationForm>

      <div v-else class="verification-view__step">
        <div v-if="sendError" class="alert alert-danger" role="alert">
          {{ sendError }}
        </div>
        <VerificationMethodSelector
          data-testid="verification-method-selector"
          :email="user.email"
          :phone="user.phone"
          v-model="verificationInputs"
        />
        <div class="buttons-container">
          <button
            class="uc-form-button"
            type="button"
            data-testid="send-code-btn"
            :disabled="isSendCodeDisabled"
            @click.prevent="chooseMethod"
          >
            {{ sendError ? 'Resend verification code' : 'Send code' }}
          </button>
          <LargeButton
            class="uc-form-button-secondary"
            @click="logout"
            type="button"
            variant="text"
            :show-arrow="false"
          >
            Logout
          </LargeButton>
          <RecaptchaCaption />
        </div>
      </div>
    </div>
  </form-page-template>
</template>

<script>
import { mapGetters, mapState } from 'vuex'
import FormPageTemplate from '@/components/FormPageTemplate.vue'
import RecaptchaCaption from '@/components/recaptcha/RecaptchaCaption.vue'
import AuthService from '@/services/AuthService'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS, VERIFICATION_METHOD } from '@/consts'
import VerificationForm from '@/components/Verification/VerificationForm.vue'
import VerificationMethodSelector from '@/views/VerificationView/VerificationMethodSelector.vue'
import LargeButton from '@/components/LargeButton.vue'

export default {
  name: 'VerificationView',
  components: {
    FormPageTemplate,
    RecaptchaCaption,
    VerificationForm,
    VerificationMethodSelector,
    LargeButton,
  },
  data() {
    return {
      verificationInputs: {
        method: VERIFICATION_METHOD.EMAIL,
        phoneInputInfo: {},
      },
      target: null,
      sendError: '',
    }
  },
  mounted() {
    this.$store.dispatch('app/hideNavigation')
  },
  computed: {
    ...mapState({
      user: (state) => state.user.user,
    }),
    ...mapGetters({
      isAutoFlowUser: 'user/isAutoFlowUser',
      isStudentVolunteer: 'user/isStudentVolunteer',
    }),
    isSms() {
      return this.verificationInputs.method === VERIFICATION_METHOD.SMS
    },
    isSendCodeDisabled() {
      return (
        this.isSms &&
        !this.user.phone &&
        !this.verificationInputs.phoneInputInfo.isValid
      )
    },
  },
  methods: {
    chooseMethod() {
      this.sendError = ''
      this.target = {
        sendTo: this.isSms
          ? this.user.phone || this.verificationInputs.phoneInputInfo.e164
          : this.user.email,
        verificationMethod: this.verificationInputs.method,
      }
    },
    onSendFailed(error) {
      this.sendError = error
      this.target = null
    },
    async onVerified({ method, sendTo }) {
      AnalyticsService.captureEvent(EVENTS.ACCOUNT_VERIFIED, {
        verificationMethod: method,
      })
      const userUpdates = { verified: true }
      if (method === VERIFICATION_METHOD.SMS) {
        userUpdates.phoneVerified = true
        userUpdates.phone = sendTo
      } else {
        userUpdates.emailVerified = true
      }
      if (!this.isStudentVolunteer) {
        await this.$store.dispatch('user/firstDashboardVisit', true)
      }

      await this.$store.dispatch('user/addToUser', userUpdates)

      if (this.isAutoFlowUser) {
        await this.$router.push('/welcome')
      } else {
        await this.$router.push('/')
      }
    },
    logout() {
      AuthService.logout({
        router: this.$router,
        store: this.$store,
      })
    },
  },
}
</script>

<style lang="scss" scoped>
.verification-view__step {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 16px;
  justify-content: space-between;
}

.buttons-container {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.uc-form-button-secondary {
  margin-top: auto;
  width: 100%;
  border: 1px solid $c-border-grey;
}

:deep(.alert) {
  margin-top: 0px;
  text-align: center;
}
</style>
