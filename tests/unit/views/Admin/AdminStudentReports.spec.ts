import { flushPromises, mount } from '@vue/test-utils'
import { AxiosError } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AdminStudentReports from '@/views/Admin/AdminStudentReports.vue'
import FormDateInput from '@/components/FormInputs/FormDateInput.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import SchoolList from '@/components/SchoolList.vue'
import NetworkService from '@/services/NetworkService'
import exportToCsv from '@/utils/export-to-csv'

vi.mock('@/utils/export-to-csv', () => ({ default: vi.fn() }))

const ORG_WITH_SITES = { key: 'org-a', name: 'Org A', sites: ['Site 1'] }
const SPONSOR = { key: 'sp-1', name: 'Sponsor One' }
const SCHOOL = {
  id: 'school-1',
  upchieveId: 'school-1',
  name: 'Lincoln High',
  districtName: null,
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
  let sessionReport: ReturnType<typeof vi.spyOn>
  let usageReport: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.clearAllMocks()
    sessionReport = vi.spyOn(NetworkService, 'adminGetSessionReport')
    usageReport = vi.spyOn(NetworkService, 'adminGetUsageReport')
    vi.spyOn(NetworkService, 'adminGetStudentPartners').mockResolvedValue({
      data: { partnerOrgs: [ORG_WITH_SITES] },
    } as never)
    vi.spyOn(NetworkService, 'adminGetSponsorOrgs').mockResolvedValue({
      data: { sponsorOrgs: [SPONSOR] },
    } as never)
    sessionReport.mockResolvedValue({
      data: { sessions: [{ Topic: 'math' }] },
    } as never)
    usageReport.mockResolvedValue({
      data: { students: [{ Email: 'a@b.org' }] },
    } as never)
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
      { sessions: [] },
      'No sessions meet the criteria',
    ],
    [
      'usage',
      'usage-report-button',
      { students: [] },
      'No students meet the criteria',
    ],
  ])('reports an empty %s result', async (report, button, data, message) => {
    const spy = report === 'session' ? sessionReport : usageReport
    spy.mockResolvedValue({ data } as never)
    const wrapper = await mountPage()
    await fillDates(wrapper, [0, 1, 2, 3])
    await click(wrapper, button)

    expect(errorText(wrapper)).toBe(message)
    expect(exportToCsv).not.toHaveBeenCalled()
  })

  it.each([
    [
      new AxiosError('bad', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 422,
        data: { err: 'bad range' },
      } as never),
      'bad range',
    ],
    [new Error('boom'), 'There was a problem with retrieving the report'],
  ])('shows the failure message for %#', async (failure, message) => {
    sessionReport.mockRejectedValue(failure)
    const wrapper = await mountPage()
    await fillDates(wrapper, [SESSION_FROM, SESSION_TO])
    await click(wrapper, 'session-report-button')

    expect(errorText(wrapper)).toBe(message)
    expect(exportToCsv).not.toHaveBeenCalled()
  })
})
