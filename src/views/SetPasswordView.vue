<template>
  <form-page-template>
    <div class="uc-form">
      <h1 class="uc-form-header">Reset Your Password</h1>
      <div v-if="msg" class="alert alert-danger" role="alert">
        {{ msg }}
      </div>

      <form v-if="!showSuccess" autocomplete="off">
        <FormEmail
          v-model="credentials.email"
          placeholder="Enter your email address"
          is-autofocused
        />

        <FormPassword
          v-model="credentials.password"
          placeholder="Create a new password"
          show-password-requirements
        />

        <FormPassword
          v-model="credentials.newpassword"
          name="re-enter-password"
          label="Re-enter Password"
          placeholder="Re-enter your new password"
          :show-password-requirements="false"
        />

        <button class="uc-form-button" type="submit" @click.prevent="submit()">
          Reset Password
        </button>
        <RecaptchaCaption />

        <loader v-if="isResettingPassword" overlay />
      </form>

      <div v-else-if="showSuccess" class="success-message">
        <p>Your password has been successfully reset!</p>
        <large-button primary routeTo="/">{{ redirectText }}</large-button>
      </div>
    </div>
  </form-page-template>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import type { AxiosError } from 'axios'
import { useUserStore } from '@/stores/user'

import AuthService from '@/services/AuthService'
import FormEmail from '@/components/FormEmail.vue'
import FormPageTemplate from '@/components/FormPageTemplate.vue'
import FormPassword from '@/components/FormPassword.vue'
import LargeButton from '@/components/LargeButton.vue'
import Loader from '@/components/Loader.vue'
import LoggerService from '@/services/LoggerService'
import RecaptchaCaption from '@/components/recaptcha/RecaptchaCaption.vue'

const props = defineProps<{
  token?: string
}>()

const router = useRouter()
const { user } = storeToRefs(useUserStore())

const msg = ref('')
const credentials = reactive({
  email: '',
  password: '',
  newpassword: '',
})
const isResettingPassword = ref(false)
const showSuccess = ref(false)

const redirectText = computed(() => (user.value ? 'Home' : 'Log in'))

function submit() {
  isResettingPassword.value = true

  AuthService.confirmReset(
    { $router: router },
    {
      token: props.token as string,
      email: credentials.email,
      password: credentials.password,
      newpassword: credentials.newpassword,
    },
    ''
  )
    .then(() => {
      isResettingPassword.value = false
      showSuccess.value = true
    })
    .catch((err: AxiosError<{ err?: string }> | undefined) => {
      isResettingPassword.value = false
      msg.value = err?.response?.data?.err ?? 'Failed: Please try again.'
      if (err?.response?.status !== 422) {
        LoggerService.noticeError(err)
      }
    })
}
</script>

<style lang="scss" scoped>
.success-message {
  @include flex-container(column, center, center);
  margin: auto 0;
  padding: 50px;
}
</style>
