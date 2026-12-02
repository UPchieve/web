import NetworkService from './NetworkService'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'
import Gleap from 'gleap'
import LoggerService from './LoggerService'
import { useSessionOfferStore } from '@/stores/session-offer'
import type { Router } from 'vue-router'
import type { Store } from 'vuex'
import type { RootState } from '@/store'

export default {
  getUser() {
    return NetworkService.user()
      .then((res) => {
        const { data } = res

        return data.user ?? {}
      })
      .catch((err) => {
        LoggerService.noticeError(err, "Couldn't retrieve user")
        throw err
      })
  },
  async setProfile(
    data: Parameters<typeof NetworkService.setProfile>[0],
    store: Store<RootState>
  ) {
    await NetworkService.setProfile(data)
    await store.dispatch('user/addToUser', data)
    AnalyticsService.captureEvent(EVENTS.PROFILE_UPDATED)
  },

  getVolunteersAvailability(certifiedSubject: string) {
    return NetworkService.getVolunteersAvailability(certifiedSubject).then(
      (res) => res.data.aggAvailabilities
    )
  },

  async switchActiveRole(
    context: { $store: any },
    activeRole: 'student' | 'volunteer'
  ) {
    const response = await NetworkService.switchActiveRole(activeRole)
    const newActiveRole = response.data.activeRole
    const newUser = response.data.user
    await context.$store.dispatch('user/addToUser', newUser)
    AnalyticsService.captureEvent(
      newActiveRole === 'volunteer'
        ? EVENTS.ROLE_SWITCHING_USER_SWITCHED_TO_VOLUNTEER_MODE
        : EVENTS.ROLE_SWITCHING_USER_SWITCHED_TO_STUDENT_MODE
    )
    Gleap.getInstance().softReInitialize()
    if (newActiveRole === 'volunteer') {
      await useSessionOfferStore().loadQueueStatus()
    }
    return newActiveRole
  },

  async completeGoogleSsoVolunteerSignup(
    data: Parameters<typeof NetworkService.completeGoogleSsoVolunteerSignup>[0]
  ) {
    return NetworkService.completeGoogleSsoVolunteerSignup(data)
  },

  /**
   * Add the volunteer role to the user's account and show them the "Building your coach experience"
   * screen
   */
  async firstTransitionToVolunteerMode(router: Router) {
    await NetworkService.addVolunteerRoleForStudent()
    await router.push('/building-your-coach-experience')
  },
  async firstTransitionToHonorSocietyCoachMode(router: Router) {
    await NetworkService.joinNThs()
    await router.push({
      path: '/building-your-coach-experience',
      query: { destination: 'nths' },
    })
  },
}
