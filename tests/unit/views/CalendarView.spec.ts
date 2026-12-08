import { beforeEach, describe, expect, test, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

import { useUserStore } from '@/stores/user'
import NetworkService from '@/services/NetworkService'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'
import { dayjs } from '@/utils/time-utils'
import { DAYS, HOURS } from '@/constants/availability'
import type { DAYS as Day, HOURS as Hour, HeatMap } from '@/types/availability'
import CalendarView from '@/views/CalendarView.vue'

// Eastern-time availability with Monday 5p on
function easternAvailability() {
  return Object.fromEntries(
    DAYS.map((day) => [
      day,
      Object.fromEntries(
        HOURS.map((hour) => [hour, day === 'Monday' && hour === '5p'])
      ),
    ])
  )
}

// Heat map in UTC with one cell over the 15 minute flag threshold
function heatMapWith(day?: Day, hour?: Hour): HeatMap {
  return Object.fromEntries(
    DAYS.map((d) => [
      d,
      Object.fromEntries(
        HOURS.map((h) => [h, d === day && h === hour ? 20 * 60 * 1000 : 0])
      ),
    ])
  ) as HeatMap
}

async function mountView(user: Record<string, unknown>) {
  useUserStore().setUser(user)
  const wrapper = mount(CalendarView)
  await flushPromises()
  return wrapper
}

const saveButton = '[data-testid="save-availability-button"]'

describe('CalendarView', () => {
  beforeEach(() => {
    vi.spyOn(NetworkService, 'getWaitTimes').mockResolvedValue({
      heatMap: heatMapWith(),
    })
    vi.spyOn(NetworkService, 'updateSchedule').mockResolvedValue({
      msg: 'Schedule saved',
    })
    vi.spyOn(AnalyticsService, 'captureEvent').mockImplementation(() => {})
  })

  test('shows the saved timezone and skips the request when nothing changed', async () => {
    const wrapper = await mountView({
      timezone: 'America/Chicago',
      availability: easternAvailability(),
    })

    expect(
      wrapper.find<HTMLSelectElement>('[data-testid="tz-selector"]').element
        .value
    ).toBe('America/Chicago')

    await wrapper.find(saveButton).trigger('click')

    expect(NetworkService.updateSchedule).not.toHaveBeenCalled()
    expect(wrapper.find(saveButton).text()).toContain('Saved')
  })

  test('falls back to the guessed timezone when the saved one is invalid', async () => {
    vi.spyOn(dayjs.tz, 'guess').mockReturnValue('America/Denver')
    const wrapper = await mountView({
      timezone: 'Nope/Zone',
      availability: easternAvailability(),
    })

    expect(
      wrapper.find<HTMLSelectElement>('[data-testid="tz-selector"]').element
        .value
    ).toBe('America/Denver')
  })

  test('saves a toggled hour converted back to Eastern time', async () => {
    const wrapper = await mountView({
      timezone: 'America/Chicago',
      availability: easternAvailability(),
    })

    // Central time is one hour behind Eastern, so 3p Central is 4p Eastern
    await wrapper.find('[data-testid="tuesday-3p"]').trigger('click')
    await wrapper.find(saveButton).trigger('click')
    await flushPromises()

    const expected = easternAvailability()
    expected.Tuesday['4p'] = true
    expect(NetworkService.updateSchedule).toHaveBeenCalledWith({
      availability: expected,
      tz: 'America/Chicago',
    })
    expect(wrapper.find(saveButton).text()).toContain('Saved')
    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
      EVENTS.AVAILABILITY_UPDATED,
      { event: EVENTS.AVAILABILITY_UPDATED }
    )
    expect(useUserStore().user.availabilityLastModifiedAt).toBeTruthy()
  })

  test.each([
    ['Asia/Calcutta', 'monday-1p'],
    ['Asia/Katmandu', 'sunday-12a'],
    ['Pacific/Marquesas', 'saturday-11p'],
    ['America/New_York', 'sunday-12a'],
    ['America/Phoenix', 'saturday-11p'],
    ['Asia/Tokyo', 'monday-1p'],
  ])(
    'keeps the selected %s slot after saving and reloading',
    async (timezone, cell) => {
      vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-07T12:00:00Z'))
      const emptyAvailability = easternAvailability()
      emptyAvailability.Monday['5p'] = false
      const wrapper = await mountView({
        timezone: 'America/New_York',
        availability: emptyAvailability,
      })

      await wrapper.find('[data-testid="tz-selector"]').setValue(timezone)
      await wrapper.find(`[data-testid="${cell}"]`).trigger('click')
      expect(wrapper.find(`[data-testid="${cell}"]`).classes()).toContain(
        'Cell-selectable--selected'
      )
      await wrapper.find(saveButton).trigger('click')
      await flushPromises()

      const saved = vi.mocked(NetworkService.updateSchedule).mock.lastCall?.[0]
      expect(saved).toBeDefined()
      wrapper.unmount()
      const reloaded = await mountView({
        timezone: saved!.tz,
        availability: saved!.availability,
      })
      expect(reloaded.find(`[data-testid="${cell}"]`).classes()).toContain(
        'Cell-selectable--selected'
      )
    }
  )

  test.each([
    // Tokyo is UTC+9: Monday 11p UTC is Tuesday 8a
    ['Asia/Tokyo', 'Monday', '11p', 'tuesday-8a'],
    // Honolulu is UTC-10: Monday 3a UTC is Sunday 5p
    ['Pacific/Honolulu', 'Monday', '3a', 'sunday-5p'],
  ] as const)(
    'flags wait times shifted to the %s day and hour',
    async (timezone, day, hour, flaggedCell) => {
      vi.spyOn(NetworkService, 'getWaitTimes').mockResolvedValue({
        heatMap: heatMapWith(day, hour),
      })
      const wrapper = await mountView({
        timezone,
        availability: easternAvailability(),
      })

      const flagged = wrapper
        .findAll('[data-testid$="a"], [data-testid$="p"]')
        .filter((cell) => cell.element.children.length > 0)
        .map((cell) => cell.attributes('data-testid'))
      expect(flagged).toEqual([flaggedCell])
    }
  )
})
