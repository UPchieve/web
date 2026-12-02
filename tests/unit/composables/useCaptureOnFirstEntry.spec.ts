import { effectScope, nextTick, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AnalyticsService from '@/services/AnalyticsService'
import { useCaptureOnFirstEntry } from '@/composables/useCaptureOnFirstEntry'

describe('useCaptureOnFirstEntry', () => {
  beforeEach(() => {
    vi.spyOn(AnalyticsService, 'captureEvent').mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('captures once when two sources are filled in turn', async () => {
    const first = ref('')
    const second = ref('')
    const scope = effectScope()
    scope.run(() =>
      useCaptureOnFirstEntry(
        'event',
        () => first.value,
        () => second.value
      )
    )

    first.value = 'a'
    await nextTick()
    second.value = 'b'
    await nextTick()

    expect(AnalyticsService.captureEvent).toHaveBeenCalledTimes(1)
    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith('event')
    scope.stop()
  })
})
