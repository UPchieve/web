import AdminCleverRoster from '@/views/Admin/AdminCleverRoster.vue'
import NetworkService from '@/services/NetworkService'
import type { CleverRosterResponse } from '@/types/roster'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  networkErrorFromServer,
  networkFailure,
} from '../../helpers/network-error'

async function submit(formTestId: string) {
  const wrapper = mount(AdminCleverRoster)
  await wrapper.get(`[data-testid=${formTestId}]`).trigger('submit')
  await flushPromises()
  return wrapper
}

describe('AdminCleverRoster', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it.each([
    ['roster', 'clever-roster-form', 'adminCleverRoster'],
    ['school mapping', 'clever-school-form', 'adminCleverAddSchoolMapping'],
  ] as const)(
    'shows the generic error when the %s call fails without a response',
    async (_name, formTestId, method) => {
      vi.spyOn(NetworkService, method).mockRejectedValue(networkFailure())

      const wrapper = await submit(formTestId)

      const alert = wrapper.get('[data-testid=clever-roster-message]')
      expect(alert.text()).toBe('Something went wrong.')
      expect(alert.classes()).toContain('alert-danger')
    }
  )

  it.each([
    [
      'roster',
      'clever-roster-form',
      'adminCleverRoster',
      422,
      'Missing district id.',
    ],
    [
      'school mapping',
      'clever-school-form',
      'adminCleverAddSchoolMapping',
      500,
      'District not found',
    ],
  ] as const)(
    'shows the server error text when the %s call fails with a response',
    async (_name, formTestId, method, status, err) => {
      vi.spyOn(NetworkService, method).mockRejectedValue(
        networkErrorFromServer(status, { err })
      )

      const wrapper = await submit(formTestId)

      expect(wrapper.get('[data-testid=clever-roster-message]').text()).toBe(
        err
      )
    }
  )

  it.each([
    ['no failed schools', {}, false],
    ['a failed school', { 'clever-1': 'School A' }, true],
  ])(
    'renders the roster report with %s',
    async (_name, failedSchools, isDanger) => {
      vi.spyOn(NetworkService, 'adminCleverRoster').mockResolvedValue({
        report: {
          updatedSchools: {
            'clever-9': {
              upchieveSchoolId: 'school-9',
              created: [],
              updated: [],
              skipped: [],
              failed: [],
            },
          },
          failedSchools,
        },
      } satisfies CleverRosterResponse)

      const wrapper = await submit('clever-roster-form')

      const alert = wrapper.get('[data-testid=clever-roster-message]')
      expect(alert.text()).toContain('clever-9')
      expect(alert.classes().includes('alert-danger')).toBe(isDanger)
    }
  )

  it('shows success after adding a school mapping', async () => {
    vi.spyOn(NetworkService, 'adminCleverAddSchoolMapping').mockResolvedValue()

    const wrapper = await submit('clever-school-form')

    const alert = wrapper.get('[data-testid=clever-roster-message]')
    expect(alert.text()).toBe('Success!')
    expect(alert.classes()).not.toContain('alert-danger')
  })
})
