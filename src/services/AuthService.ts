import isEmail from 'validator/lib/isEmail'
import AnalyticsService from './AnalyticsService'
import LoggerService from './LoggerService'
import NetworkService, { type StudentRegistrationData } from './NetworkService'
import { socket } from '@/socket'
import type { AuthPayload } from '@/contracts/auth'
import { useUserStore } from '@/stores/user'
import type { Router } from 'vue-router'

type LogoutContext = {
  router: Router
}

export async function logout(context: LogoutContext, logoutRoute?: string) {
  try {
    await NetworkService.logout()
  } finally {
    await handleLogout(context, logoutRoute)
  }
}

export async function handleLogout(
  context: LogoutContext,
  logoutRoute?: string
) {
  const { router } = context
  useUserStore().clear()
  resetServices()
  socket.disconnect()
  await router.push(logoutRoute ?? '/logout')
}

export function getStatus() {
  return NetworkService.authStatus()
}

function resetServices() {
  AnalyticsService.reset()
  LoggerService.reset()
}

export default {
  async login(creds: AuthPayload) {
    const { email, password } = creds
    if (!email || !password || !isEmail(email) || password.length < 1) {
      return Promise.reject('Invalid login form submission')
    }

    const { user, linkedProvider } = await NetworkService.login(creds)
    if (!user) {
      throw new Error('No user returned from auth service')
    }
    return { user, linkedProvider }
  },

  async registerStudent(signupData: StudentRegistrationData) {
    await NetworkService.registerStudent(signupData)
  },

  async sendReset(
    context: { msg: string; $router: Router },
    email: string,
    redirect: string
  ) {
    return NetworkService.sendReset({ email }).then((res) => {
      context.msg = res.msg

      if (redirect) {
        setTimeout(() => {
          context.$router.push(redirect)
        }, 2000)
      }
    })
  },

  async confirmReset(
    context: { $router: Router },
    credentials: Parameters<typeof NetworkService.confirmReset>[0],
    redirect: string
  ) {
    return NetworkService.confirmReset(credentials).then(() => {
      if (redirect) {
        setTimeout(() => {
          context.$router.push(redirect)
        }, 2000)
      }
    })
  },

  async initiateVerification(
    data: Parameters<typeof NetworkService.sendVerification>[0]
  ) {
    return NetworkService.sendVerification(data)
  },

  async confirmVerification(
    data: Parameters<typeof NetworkService.confirmVerification>[0]
  ) {
    return NetworkService.confirmVerification(data)
  },

  logout,
}
