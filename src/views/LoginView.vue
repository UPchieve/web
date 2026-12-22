<script setup lang="ts">
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { computed, reactive, ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import AnalyticsService from '@/services/AnalyticsService'
import AuthService from '@/services/AuthService'
import LoggerService from '@/services/LoggerService'
import { SsoProvider } from '@/services/SsoService'
import FormEmail from '@/components/FormEmail.vue'
import FormPassword from '@/components/FormPassword.vue'
import FormPageTemplate from '@/components/FormPageTemplate.vue'
import LineDivider from '@/components/LineDivider.vue'
import SsoButton from '@/components/SsoButton.vue'
import Spinner from '@/components/Spinner.vue'
import { EVENTS } from '@/consts'
import config from '@/config'
import { getQueryString, sameOriginUrl } from '@/utils/router-utils'
import { showToast } from '@/utils/toast'
import {
  isNetworkError,
  getPendingSsoLink,
  sendPendingSsoLinkCode,
  confirmPendingSsoLinkCode,
} from '@/services/NetworkService'
import type { PendingSsoLinkResponse } from '@upchieve/api-contracts/auth'
import type { LegacyUserPublic } from '@/types/users'
import FormInput from '@/components/FormInput.vue'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const query = route.query
const provider = getQueryString(query.provider)

const error = ref<string>()
const message = ref(getQueryString(query.message))
const isLoggingIn = ref(false)
const hasLoginError = ref(false)
const credentials = reactive({
  email: getQueryString(query.email),
  password: '',
})

const useNewSignUpFlow = computed<boolean>(
  () => useFeatureFlagsStore().useNewSignUpFlow
)
const formPageTemplateLayout = computed(() =>
  useNewSignUpFlow.value ? 'panel-left-50p' : 'card'
)
const isValidForm = computed(() =>
  Boolean(credentials.email && credentials.password)
)

const PROVIDER_NAMES: Record<string, string> = {
  google: 'Google',
  clever: 'Clever',
  classlink: 'ClassLink',
}

const linkProvider = getQueryString(query.linkProvider) as
  | SsoProvider
  | undefined
const isLinking = ref(!!linkProvider)
const pendingLink = ref<PendingSsoLinkResponse>()
const pendingLinkExpired = ref(false)
const providerName = computed(
  () => PROVIDER_NAMES[linkProvider ?? ''] ?? 'your school account'
)

const codeSent = ref(false)
const code = ref('')
const isSendingCode = ref(false)

onMounted(async () => {
  if (!isLinking.value) return
  try {
    const link = await getPendingSsoLink()
    pendingLink.value = link
    credentials.email = link.email
  } catch (err) {
    isLinking.value = false
    if (!(isNetworkError(err) && err.status === 404)) {
      error.value = 'Something went wrong. Please try signing in again.'
      LoggerService.noticeError(err)
    }
  }
})

localStorage.removeItem('isSSOSignUpRedirect')

if (query['401'] === 'true') {
  error.value = 'Your session has expired. Please log in again.'
}
if (query['400'] === 'true') {
  if (provider === SsoProvider.GOOGLE) {
    AnalyticsService.captureEvent(
      EVENTS.USER_DOES_NOT_HAVE_LINKED_GOOGLE_ACCOUNT
    )
  }
  if (provider === SsoProvider.CLEVER) {
    AnalyticsService.captureEvent(
      EVENTS.USER_DOES_NOT_HAVE_LINKED_CLEVER_ACCOUNT
    )
  }
  error.value = provider
    ? `Your ${provider} account is not associated with this account.`
    : 'Something went wrong. Please verify your login method and try again.'
  LoggerService.noticeError(`${provider} error: ${error.value}`)
}

async function signIn(): Promise<void> {
  if (!isValidForm.value) return
  isLoggingIn.value = true
  hasLoginError.value = false
  const linkPendingSso = isLinking.value && !!pendingLink.value
  let user: LegacyUserPublic
  try {
    const result = await AuthService.login({
      email: credentials.email,
      password: credentials.password,
      linkPendingSso,
    })
    user = result.user

    if (linkPendingSso && !result.linkedProvider) {
      if (getRedirectAfterLogin())
        sessionStorage.setItem('ssoNotLinkedToast', ssoNotLinkedMessage.value)
      else void showToast(ssoNotLinkedMessage.value)
    }
  } catch {
    hasLoginError.value = true
    isLoggingIn.value = false
    return
  }

  try {
    await finishLogin(user)
  } finally {
    isLoggingIn.value = false
  }
}

const ssoNotLinkedMessage = computed(
  () =>
    `You're signed in, but we couldn't connect your ${providerName.value} account. Sign in with ${providerName.value} again to connect it.`
)

function signInWithSso(provider: SsoProvider): void {
  isLoggingIn.value = true
  captureSsoClickEvent(provider)
  const params = new URLSearchParams({
    provider,
    isLogin: 'true',
    redirect: getQueryString(route.query.redirect),
    errorRedirect: '/login',
  })
  window.location.replace(`${config.serverRoot}/auth/sso?${params.toString()}`)
  isLoggingIn.value = false
}

function captureSsoClickEvent(provider: SsoProvider): void {
  if (provider === SsoProvider.GOOGLE) {
    AnalyticsService.captureEvent(EVENTS.USER_CLICKED_SIGN_IN_WITH_GOOGLE)
  }
  if (provider === SsoProvider.CLEVER) {
    AnalyticsService.captureEvent(EVENTS.USER_CLICKED_SIGN_IN_WITH_CLEVER)
  }
  if (provider === SsoProvider.CLASSLINK) {
    AnalyticsService.captureEvent(EVENTS.USER_CLICKED_SIGN_IN_WITH_CLASSLINK)
  }
}

function getRedirectAfterLogin(): string | undefined {
  return pendingLink.value?.redirect || getQueryString(route.query.redirect)
}

async function finishLogin(user: LegacyUserPublic): Promise<void> {
  userStore.setUser(user)
  const redirect = getRedirectAfterLogin()
  if (redirect) {
    // A full page load bootstraps feature flags for the signed-in user before
    // any route guard runs; an in-app push would read the signed-out flags
    window.location.assign(sameOriginUrl(router, redirect))
    return
  }

  try {
    await router.push('/')
  } catch {
    // Login worked, so try a full page load if navigation fails
    window.location.assign(router.resolve('/').href)
  }
}

function markPendingLinkExpired() {
  pendingLink.value = undefined
  codeSent.value = false
  code.value = ''
  pendingLinkExpired.value = true
}

async function sendCode() {
  isSendingCode.value = true
  error.value = undefined
  try {
    await sendPendingSsoLinkCode()
    codeSent.value = true
  } catch (err) {
    if (isNetworkError(err) && err.status === 404) markPendingLinkExpired()
    else
      error.value =
        (isNetworkError(err) ? err.serverMessage : undefined) ??
        'We could not send a code. Please try again.'
  } finally {
    isSendingCode.value = false
  }
}

async function confirmCode() {
  isLoggingIn.value = true
  error.value = undefined
  try {
    const { user } = await confirmPendingSsoLinkCode(code.value.trim())
    await finishLogin(user)
  } catch (err) {
    if (isNetworkError(err) && err.status === 404) markPendingLinkExpired()
    else
      error.value =
        (isNetworkError(err) ? err.serverMessage : undefined) ??
        'That code did not work. Please try again.'
  } finally {
    isLoggingIn.value = false
  }
}
</script>

<template>
  <form-page-template
    :layout="formPageTemplateLayout"
    panelImg="updog-subjects"
    @submit.prevent="signIn"
  >
    <div class="uc-form">
      <h1 class="uc-form-header" data-testid="login-heading">
        Hey, welcome back!
      </h1>
      <div
        v-if="isLinking && pendingLink"
        class="alert alert-info"
        role="status"
        data-testid="sso-link-message"
      >
        <strong
          >You already have an UPchieve account with
          {{ pendingLink.email }}.</strong
        >
        <div v-if="pendingLink.proof === 'password'">
          Sign in once to connect {{ providerName }}.
        </div>
        <div v-else-if="pendingLink.proof === 'code'">
          We'll email you a code to connect {{ providerName }}.
        </div>
        <div v-else>
          We can't confirm this account is yours. Ask your teacher or contact
          support@upchieve.org for help.
        </div>
      </div>
      <div
        v-else-if="isLinking && pendingLinkExpired"
        class="alert alert-danger"
        role="alert"
        data-testid="sso-link-expired"
      >
        <strong>That took too long.</strong>
        <div>Please sign in with {{ providerName }} again.</div>
        <SsoButton
          @click="signInWithSso(linkProvider!)"
          class="sso-button"
          :buttonText="providerName"
          :ssoMethod="linkProvider!"
        />
      </div>
      <div
        v-if="hasLoginError"
        class="login-error"
        role="alert"
        data-testid="error"
      >
        <strong>Email and password don't match</strong>
        <div>
          Check both, or use the button below if you signed up with Google,
          Clever, or ClassLink.
        </div>
        <router-link to="/resetpassword" class="uc-link">
          Reset password
        </router-link>
      </div>
      <div
        v-else-if="error || message"
        class="alert"
        :class="{ 'alert-success': !!message, 'alert-danger': !!error }"
        role="alert"
        data-testid="error"
      >
        {{ error ?? message }}
      </div>
      <form
        v-if="!isLinking || pendingLink?.proof === 'password'"
        autocomplete="off"
      >
        <!-- TODO: Do we want autofocus? -->
        <FormEmail
          v-model="credentials.email"
          testid="inputEmail"
          :placeholder="useNewSignUpFlow ? 'Email' : 'Enter your email address'"
          :is-required="false"
          is-autofocused
          autocomplete="username"
        />
        <FormPassword
          v-model="credentials.password"
          testid="inputPassword"
          :placeholder="useNewSignUpFlow ? 'Password' : 'Enter your password'"
          :is-required="false"
          :show-password-requirements="false"
          autocomplete="current-password"
        />
        <router-link to="/resetpassword" class="uc-link subtext">
          Forgot your password?
        </router-link>
        <button
          class="uc-form-button"
          data-testid="loginButton"
          type="submit"
          @click.prevent="signIn"
          :disabled="!isValidForm || isLoggingIn"
        >
          <Spinner
            v-if="isLoggingIn"
            class="button-spinner"
            :container-width="16"
            :container-height="16"
            :width="16"
            :height="16"
            :thickness="2"
          />
          {{
            isLoggingIn
              ? 'Signing in...'
              : useNewSignUpFlow
                ? 'Log in'
                : 'Sign In'
          }}
        </button>
        <LineDivider
          :text="useNewSignUpFlow ? 'Or continue with:' : 'Sign In with'"
        />
        <div class="sso-container">
          <SsoButton
            @click="signInWithSso(SsoProvider.GOOGLE)"
            class="sso-button"
            data-testid="googleSsoButton"
            :buttonText="'Google'"
            :ssoMethod="SsoProvider.GOOGLE"
          />
          <SsoButton
            @click="signInWithSso(SsoProvider.CLEVER)"
            class="sso-button"
            data-testid="cleverSsoButton"
            buttonText="Clever"
            :ssoMethod="SsoProvider.CLEVER"
          />
          <SsoButton
            @click="signInWithSso(SsoProvider.CLASSLINK)"
            class="sso-button"
            data-testid="classLinkSsoButton"
            buttonText="ClassLink"
            :ssoMethod="SsoProvider.CLASSLINK"
          />
        </div>
      </form>
      <form
        v-else-if="pendingLink?.proof === 'code'"
        autocomplete="off"
        data-testid="sso-link-code-form"
      >
        <button
          v-if="!codeSent"
          class="uc-form-button"
          type="button"
          :disabled="isSendingCode"
          @click="sendCode"
        >
          {{ isSendingCode ? 'Sending...' : 'Email me a code' }}
        </button>
        <template v-else>
          <FormInput
            v-model="code"
            name="code"
            label="6-digit code"
            placeholder="123456"
          />
          <button
            class="uc-form-button"
            type="submit"
            :disabled="code.trim().length !== 6 || isLoggingIn"
            @click.prevent="confirmCode"
          >
            {{ isLoggingIn ? 'Signing in...' : 'Continue' }}
          </button>
          <a class="uc-link subtext" @click="sendCode">Send a new code</a>
        </template>
      </form>
      <p class="uc-form-text">
        Need an account?
        <router-link
          :to="{ path: '/sign-up', query: { redirect: route.query.redirect } }"
          class="uc-link"
          >Sign Up</router-link
        >
      </p>
    </div>
  </form-page-template>
</template>

<style lang="scss" scoped>
.login-error {
  border: 2px solid #fbbc05;
  border-radius: 8px;
  background-color: rgba(251, 188, 5, 0.1);
  padding: 8px 12px;
  margin: 25px 0;

  strong,
  div,
  a {
    display: block;
    margin-bottom: 6px;
  }

  a:last-child {
    margin-bottom: 0;
  }
}

.uc-form-text {
  text-align: center;
}

.uc-link.subtext {
  margin: 2px 0 0 10px;
}

.button-spinner {
  margin-right: 6px;
  :deep(div) {
    border-color: $c-secondary-grey transparent transparent transparent;
  }
}
</style>
