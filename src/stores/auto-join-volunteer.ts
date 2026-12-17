import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { useUserStore } from '@/stores/user'
import { useVolunteerStore } from '@/stores/volunteer'
import * as AutoJoinVolunteerService from '@/services/AutoJoinVolunteerService'

export const useAutoJoinVolunteerStore = defineStore(
  'autoJoinVolunteer',
  () => {
    const cooldownId = ref<ReturnType<typeof setTimeout> | null>(null)

    // The auto-join group (e.g. 'america-counts', 'fws') or null
    const autoJoinGroupKey = computed(() =>
      AutoJoinVolunteerService.getAutoJoinGroupKey(useUserStore().user)
    )

    const isAutoJoinVolunteer = computed(() => autoJoinGroupKey.value !== null)

    function maybeJoin() {
      if (isAutoJoinVolunteer.value) {
        const sessions = useVolunteerStore().autoJoinableSessions
        AutoJoinVolunteerService.maybeAutoJoinOldestSession(sessions)
      }
    }

    function startCooldown(cooldown = 0) {
      if (isAutoJoinVolunteer.value) {
        const id = setTimeout(() => {
          cooldownId.value = null
          const sessions = useVolunteerStore().autoJoinableSessions
          AutoJoinVolunteerService.maybeAutoJoinOldestSession(sessions)
        }, cooldown)
        cooldownId.value = id
      }
    }

    return {
      cooldownId,
      autoJoinGroupKey,
      isAutoJoinVolunteer,
      maybeJoin,
      startCooldown,
    }
  }
)
