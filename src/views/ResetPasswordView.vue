<template>
  <form-page-template>
    <div class="uc-form">
      <h1 class="uc-form-header">Reset Your Password</h1>
      <p v-if="!error && !msg" class="uc-form-text">
        Enter the email associated with your account and we'll email
        instructions to reset your password.
      </p>

      <div v-if="error" class="alert alert-danger" role="alert">
        {{ error }}
      </div>

      <div v-if="msg" class="uc-form-text message">{{ msg }}</div>

      <form v-else autocomplete="off">
        <FormEmail
          v-model="email"
          name="inputEmail"
          label="Email"
          placeholder="Enter your email address"
          is-autofocused
        />

        <button
          class="uc-form-button"
          type="submit"
          @click.prevent="submit()"
          :disabled="isSendingEmail"
        >
          Send
        </button>
      </form>

      <loader v-if="isSendingEmail" overlay />
      <p v-if="!error && !msg" class="uc-form-text">
        Remember your password?
        <router-link to="/login" class="uc-link">Log In</router-link>
      </p>
    </div>
  </form-page-template>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import type { AxiosError } from 'axios'
import AuthService from '@/services/AuthService'
import FormEmail from '@/components/FormEmail.vue'
import FormPageTemplate from '@/components/FormPageTemplate.vue'
import Loader from '@/components/Loader.vue'
import LoggerService from '@/services/LoggerService'

const router = useRouter()
const email = ref('')
const msg = ref('')
const error = ref('')
const isSendingEmail = ref(false)

const sendResetContext = {
  get msg() {
    return msg.value
  },
  set msg(value: string) {
    msg.value = value
  },
  $router: router,
}

function submit() {
  isSendingEmail.value = true
  error.value = ''
  AuthService.sendReset(sendResetContext, email.value, '')
    .then(() => (isSendingEmail.value = false))
    .catch((err: AxiosError<{ err?: string }> | undefined) => {
      error.value = err?.response?.data?.err ?? 'Failed: Please try again.'
      isSendingEmail.value = false
      if (err?.response?.status !== 422) {
        LoggerService.noticeError(err)
      }
    })
}
</script>

<style lang="scss" scoped>
.uc-form-text {
  text-align: center;

  &.message {
    margin-top: 40%;
  }
}
</style>
