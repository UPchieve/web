import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import vuexStore from '@/store'
import * as AmericaCountsVolunteerService from '@/services/AmericaCountsVolunteerService'

export const useAmericaCountsVolunteerStore = defineStore(
  'americaCountsVolunteer',
  () => {
    const cooldownId = ref<ReturnType<typeof setTimeout> | null>(null)

    const isAmericaCountsVolunteer = computed(() =>
      vuexStore.state.user.user?.sponsorships?.some(
        (sponsorship: { key: string }) => sponsorship.key === 'america-counts'
      )
    )

    function maybeJoin() {
      if (isAmericaCountsVolunteer.value) {
        const sessions = vuexStore.getters['volunteer/autoJoinableSessions']
        AmericaCountsVolunteerService.maybeAutoJoinOldestSession(sessions)
      }
    }

    function startCooldown(cooldown = 0) {
      if (isAmericaCountsVolunteer.value) {
        const id = setTimeout(() => {
          cooldownId.value = null
          const sessions = vuexStore.getters['volunteer/autoJoinableSessions']
          AmericaCountsVolunteerService.maybeAutoJoinOldestSession(sessions)
        }, cooldown)
        cooldownId.value = id
      }
    }

    return { cooldownId, isAmericaCountsVolunteer, maybeJoin, startCooldown }
  }
)
