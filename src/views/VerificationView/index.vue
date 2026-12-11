<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getQueryString, isAppPath } from '@/utils/router-utils'
import { useUserStore } from '@/stores/user'
import { useAppStore } from '@/stores/app'
import { useSessionStore } from '@/stores/session'
import FormPageTemplate from '@/components/FormPageTemplate.vue'
import LargeButton from '@/components/LargeButton.vue'
import RecaptchaCaption from '@/components/recaptcha/RecaptchaCaption.vue'
import VerificationForm from '@/components/Verification/VerificationForm.vue'
import VerificationMethodSelector, {
  type VerificationInputs,
} from '@/views/VerificationView/VerificationMethodSelector.vue'
import AuthService from '@/services/AuthService'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS, VERIFICATION_METHOD } from '@/consts'

const userStore = useUserStore()
const appStore = useAppStore()
const sessionStore = useSessionStore()
const router = useRouter()
const route = useRoute()

const user = computed(() => userStore.user)

const verificationInputs = ref<VerificationInputs>({
  method: VERIFICATION_METHOD.EMAIL,
  phoneInputInfo: {},
})
const target = ref<{
  sendTo: string
  verificationMethod: VERIFICATION_METHOD
} | null>(null)
const sendError = ref('')

const isSms = computed(
  () => verificationInputs.value.method === VERIFICATION_METHOD.SMS
)
const isSendCodeDisabled = computed(
  () =>
    isSms.value &&
    !user.value.phone &&
    !verificationInputs.value.phoneInputInfo.isValid
)

onMounted(() => {
  appStore.hideNavigation()
})

function chooseMethod() {
  sendError.value = ''
  target.value = {
    sendTo: isSms.value
      ? user.value.phone || verificationInputs.value.phoneInputInfo.e164
      : user.value.email,
    verificationMethod: verificationInputs.value.method,
  }
}

function onSendFailed(error: string) {
  sendError.value = error
  target.value = null
}

async function onVerified({
  method,
  sendTo,
}: {
  method: VERIFICATION_METHOD
  sendTo: string
}) {
  AnalyticsService.captureEvent(EVENTS.ACCOUNT_VERIFIED, {
    verificationMethod: method,
  })
  const userUpdates =
    method === VERIFICATION_METHOD.SMS
      ? { verified: true, phoneVerified: true, phone: sendTo }
      : { verified: true, emailVerified: true }
  if (!userStore.isStudentVolunteer) {
    sessionStore.firstDashboardVisit(true)
  }

  userStore.addToUser(userUpdates)

  const redirect = getQueryString(route.query.redirect)
  const destination = isAppPath(redirect)
    ? redirect
    : userStore.isAutoFlowUser
      ? '/welcome'
      : '/'
  await router.push(destination)
}

function logout() {
  AuthService.logout({ router })
}
</script>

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
