import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { useUserStore } from '@/stores/user'
import { useVolunteerStore } from '@/stores/volunteer'
import * as AmericaCountsVolunteerService from '@/services/AmericaCountsVolunteerService'

export const useAmericaCountsVolunteerStore = defineStore(
  'americaCountsVolunteer',
  () => {
    const cooldownId = ref<ReturnType<typeof setTimeout> | null>(null)

    const isAmericaCountsVolunteer = computed(() =>
      useUserStore().user?.sponsorships?.some(
        (sponsorship: { key: string }) => sponsorship.key === 'america-counts'
      )
    )

    function maybeJoin() {
      if (isAmericaCountsVolunteer.value) {
        const sessions = useVolunteerStore().autoJoinableSessions
        AmericaCountsVolunteerService.maybeAutoJoinOldestSession(sessions)
      }
    }

    function startCooldown(cooldown = 0) {
      if (isAmericaCountsVolunteer.value) {
        const id = setTimeout(() => {
          cooldownId.value = null
          const sessions = useVolunteerStore().autoJoinableSessions
          AmericaCountsVolunteerService.maybeAutoJoinOldestSession(sessions)
        }, cooldown)
        cooldownId.value = id
      }
    }

    return { cooldownId, isAmericaCountsVolunteer, maybeJoin, startCooldown }
  }
)
