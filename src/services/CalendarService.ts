import NetworkService from './NetworkService'
import { useUserStore } from '@/stores/user'
import type { Availability } from '@/types/availability'

export default {
  updateSchedule(availability: Availability, tz: string) {
    const userStore = useUserStore()
    userStore.updateAvailability(availability)
    userStore.updateTimezone(tz)
    return NetworkService.updateSchedule({
      availability,
      tz,
    })
  },

  getWaitTimes() {
    return NetworkService.getWaitTimes()
      .then((response) => response.data.heatMap)
      .catch(() => ({
        /* return empty waittimes object */
      }))
  },
}
