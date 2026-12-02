import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import AdminStudentReports from '@/views/Admin/AdminStudentReports.vue'
import FormDateInput from '@/components/FormInputs/FormDateInput.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import SchoolList from '@/components/SchoolList.vue'
import NetworkService from '@/services/NetworkService'
import exportToCsv from '@/utils/export-to-csv'
import type {
  SessionReportPublic,
  UsageReportPublic,
} from '@upchieve/api-contracts/reports'
import { networkErrorFromServer } from '../../helpers/network-error'

vi.mock('@/utils/export-to-csv', () => ({ default: vi.fn() }))

const ORG_WITH_SITES = { key: 'org-a', name: 'Org A', sites: ['Site 1'] }
const SPONSOR = { key: 'sp-1', name: 'Sponsor One' }
const SCHOOL = {
  id: 'school-1',
  upchieveId: 'school-1',
  name: 'Lincoln High',
  districtName: undefined,
  city: 'Albany',
  state: 'NY',
}

const JOINED_AFTER = 0
const JOINED_BEFORE = 1
const SESSION_FROM = 2
const SESSION_TO = 3

async function mountPage() {
  const wrapper = mount(AdminStudentReports, { shallow: true })
  await flushPromises()
  return wrapper
}
type Page = Awaited<ReturnType<typeof mountPage>>

async function fillDates(wrapper: Page, indexes: number[]) {
  const inputs = wrapper.findAllComponents(FormDateInput)
  for (const i of indexes)
    await inputs[i].setValue(`2026-11-0${i + 1}T12:00:00Z`)
}

const click = (wrapper: Page, testid: string) =>
  wrapper.get(`[data-testid="${testid}"]`).trigger('click')
const errorText = (wrapper: Page) =>
  wrapper.get('[data-testid="report-error"]').text()

describe('AdminStudentReports', () => {
  let sessionReport: MockInstance<typeof NetworkService.adminGetSessionReport>
  let usageReport: MockInstance<typeof NetworkService.adminGetUsageReport>

  beforeEach(() => {
    vi.clearAllMocks()
    sessionReport = vi.spyOn(NetworkService, 'adminGetSessionReport')
    usageReport = vi.spyOn(NetworkService, 'adminGetUsageReport')
    vi.spyOn(NetworkService, 'adminGetStudentPartners').mockResolvedValue({
      partnerOrgs: [ORG_WITH_SITES],
    } as never)
    vi.spyOn(NetworkService, 'adminGetSponsorOrgs').mockResolvedValue({
      sponsorOrgs: [SPONSOR],
    } as never)
    sessionReport.mockResolvedValue({
      sessions: [{ Topic: 'math' } as SessionReportPublic],
    })
    usageReport.mockResolvedValue({
      students: [{ Email: 'a@b.org' } as UsageReportPublic],
    })
  })

  it.each([
    ['session', 'session-report-button', [], 'Session from'],
    [
      'usage',
      'usage-report-button',
      [SESSION_FROM, SESSION_TO],
      'Joined after',
    ],
    [
      'usage',
      'usage-report-button',
      [JOINED_AFTER, JOINED_BEFORE],
      'Session from',
    ],
  ])(
    'asks for a missing date before the %s report runs (%#)',
    async (_report, button, filled, missing) => {
      const wrapper = await mountPage()
      await fillDates(wrapper, filled)
      await click(wrapper, button)

      expect(errorText(wrapper)).toContain(missing)
      expect(sessionReport).not.toHaveBeenCalled()
      expect(usageReport).not.toHaveBeenCalled()
    }
  )

  it('offers the partner and sponsor orgs from the server', async () => {
    const wrapper = await mountPage()
    const selects = wrapper.findAllComponents(FormSelect)

    expect(selects[0].props('options')).toEqual([ORG_WITH_SITES])
    expect(selects[1].props('options')).toEqual([SPONSOR])
  })

  it('sends the chosen filters and names the file after the narrowest one', async () => {
    const wrapper = await mountPage()
    await fillDates(wrapper, [SESSION_FROM, SESSION_TO])
    await wrapper.findAllComponents(FormSelect)[0].setValue(ORG_WITH_SITES)
    await wrapper.findAllComponents(FormSelect)[1].setValue('Site 1')
    wrapper.findComponent(SchoolList).props('setHighSchool')(SCHOOL)
    await click(wrapper, 'session-report-button')

    expect(sessionReport).toHaveBeenCalledWith({
      joinedBefore: 'Invalid Date',
      joinedAfter: 'Invalid Date',
      sessionRangeFrom: '11-03-2026',
      sessionRangeTo: '11-04-2026',
      highSchoolId: 'school-1',
      studentPartnerOrg: 'org-a',
      studentPartnerSite: 'Site 1',
      sponsorOrg: '',
    })
    expect(vi.mocked(exportToCsv).mock.calls[0][0]).toMatch(
      /^Site 1_Session_Report_/
    )
  })

  it('treats "All sites" as no site filter', async () => {
    const wrapper = await mountPage()
    await fillDates(wrapper, [SESSION_FROM, SESSION_TO])
    await wrapper.findAllComponents(FormSelect)[0].setValue(ORG_WITH_SITES)
    await wrapper.findAllComponents(FormSelect)[1].setValue('All sites')
    await click(wrapper, 'session-report-button')

    expect(sessionReport).toHaveBeenCalledWith(
      expect.objectContaining({
        studentPartnerOrg: 'org-a',
        studentPartnerSite: '',
      })
    )
    expect(vi.mocked(exportToCsv).mock.calls[0][0]).toMatch(/^Org A_/)
  })

  it('runs the usage report with all four dates and a sponsor org', async () => {
    const wrapper = await mountPage()
    await fillDates(wrapper, [0, 1, 2, 3])
    await wrapper.findAllComponents(FormSelect)[1].setValue(SPONSOR)
    await click(wrapper, 'usage-report-button')

    expect(usageReport).toHaveBeenCalledWith(
      expect.objectContaining({
        joinedAfter: '11-01-2026',
        joinedBefore: '11-02-2026',
        sponsorOrg: 'sp-1',
      })
    )
    expect(vi.mocked(exportToCsv).mock.calls[0][0]).toMatch(
      /^Sponsor One_Usage_Report_/
    )
  })

  it.each([
    [
      'session',
      'session-report-button',
      () => sessionReport.mockResolvedValue({ sessions: [] }),
      'No sessions meet the criteria',
    ],
    [
      'usage',
      'usage-report-button',
      () => usageReport.mockResolvedValue({ students: [] }),
      'No students meet the criteria',
    ],
  ] as const)(
    'reports an empty %s result',
    async (_report, button, mockEmpty, message) => {
      mockEmpty()
      const wrapper = await mountPage()
      await fillDates(wrapper, [
        JOINED_AFTER,
        JOINED_BEFORE,
        SESSION_FROM,
        SESSION_TO,
      ])
      await click(wrapper, button)

      expect(errorText(wrapper)).toBe(message)
      expect(exportToCsv).not.toHaveBeenCalled()
    }
  )

  it.each([
    [
      'a session 422',
      'session-report-button',
      'adminGetSessionReport',
      422,
      { err: 'bad range' },
      'bad range',
    ],
    [
      'a usage 422',
      'usage-report-button',
      'adminGetUsageReport',
      422,
      { err: 'bad range' },
      'bad range',
    ],
    [
      'a 500 with an err',
      'session-report-button',
      'adminGetSessionReport',
      500,
      { err: 'db down' },
      'There was a problem with retrieving the report',
    ],
  ] as const)(
    'shows the failure message for %s',
    async (_name, button, method, status, body, message) => {
      vi.spyOn(NetworkService, method).mockRejectedValue(
        networkErrorFromServer(status, body)
      )
      const wrapper = await mountPage()
      await fillDates(wrapper, [
        JOINED_AFTER,
        JOINED_BEFORE,
        SESSION_FROM,
        SESSION_TO,
      ])
      await click(wrapper, button)

      expect(errorText(wrapper)).toBe(message)
      expect(exportToCsv).not.toHaveBeenCalled()
    }
  )

  it('shows the generic message for a non-HTTP error', async () => {
    sessionReport.mockRejectedValue(new Error('boom'))
    const wrapper = await mountPage()
    await fillDates(wrapper, [SESSION_FROM, SESSION_TO])
    await click(wrapper, 'session-report-button')

    expect(errorText(wrapper)).toBe(
      'There was a problem with retrieving the report'
    )
    expect(exportToCsv).not.toHaveBeenCalled()
  })
})
