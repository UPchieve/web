import { watch } from 'vue'
import AnalyticsService from '@/services/AnalyticsService'

/** Capture the event the first time any source goes from empty to filled. */
export function useCaptureOnFirstEntry(
  event: string,
  ...sources: Array<() => string | undefined>
) {
  let hasEntered = false
  for (const source of sources) {
    watch(source, (current, old) => {
      if (current && !old) {
        if (!hasEntered) {
          AnalyticsService.captureEvent(event)
        }
        hasEntered = true
      }
    })
  }
}
