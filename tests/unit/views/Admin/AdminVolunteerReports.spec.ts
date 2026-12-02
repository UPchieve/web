import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import AdminVolunteerReports from '@/views/Admin/AdminVolunteerReports.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import NetworkService from '@/services/NetworkService'
import exportToCsv from '@/utils/export-to-csv'
import fileDownload from '@/utils/file-download'
import type { TelecomReportPublic } from '@upchieve/api-contracts/reports'
import {
  networkErrorFromServer,
  networkFailure,
} from '../../helpers/network-error'

vi.mock('@/utils/export-to-csv', () => ({ default: vi.fn() }))
vi.mock('@/utils/file-download', () => ({ default: vi.fn() }))

const ROW: TelecomReportPublic = {
  name: 'A',
  email: 'a@x.org',
  eventId: 1,
  date: '11-01-2026',
  hours: 1,
}
const ORG = { key: 'acme', name: 'Acme' }
const GENERIC = 'There was a problem with retrieving the report'
const ANALYTICS = 'analytics-report-button'
const TELECOM = 'telecom-report-button'

const encode = (value: unknown) =>
  new TextEncoder().encode(JSON.stringify(value)).buffer

const pageErrors: unknown[] = []

async function mountPage() {
  const wrapper = mount(AdminVolunteerReports, {
    shallow: true,
    global: { config: { errorHandler: (e) => pageErrors.push(e) } },
  })
  await flushPromises()
  await wrapper.findComponent(FormSelect).setValue(ORG)
  return wrapper
}
type Page = Awaited<ReturnType<typeof mountPage>>

async function generate(wrapper: Page, button: string) {
  await wrapper.get(`[data-testid="${button}"]`).trigger('click')
  await flushPromises()
}
const errorText = (wrapper: Page) =>
  wrapper.get('[data-testid="report-error"]').text()

describe('AdminVolunteerReports', () => {
  let analytics: MockInstance<
    typeof NetworkService.adminGetPartnerAnalyticsReport
  >
  let telecom: MockInstance<
    typeof NetworkService.adminGetVolunteerTelecomReport
  >

  beforeEach(() => {
    vi.clearAllMocks()
    pageErrors.length = 0
    vi.spyOn(NetworkService, 'adminGetVolunteerPartners').mockResolvedValue({
      partnerOrgs: [ORG],
    } as never)
    analytics = vi.spyOn(NetworkService, 'adminGetPartnerAnalyticsReport')
    telecom = vi.spyOn(NetworkService, 'adminGetVolunteerTelecomReport')
  })

  it('downloads the analytics report named for the org', async () => {
    const buffer = new ArrayBuffer(8)
    analytics.mockResolvedValue(buffer)
    const wrapper = await mountPage()
    expect(wrapper.findComponent(FormSelect).props('options')).toEqual([ORG])
    await generate(wrapper, ANALYTICS)

    expect(fileDownload).toHaveBeenCalledWith(
      buffer,
      'Acme-analytics-report.xlsx'
    )
  })

  it.each([
    ['a 422 with err', 422, { err: 'bad range' }, 'bad range'],
    ['a 500 with err', 500, { err: 'db down' }, GENERIC],
  ])(
    'decodes the analytics error body for %s',
    async (_name, status, body, message) => {
      analytics.mockRejectedValue(networkErrorFromServer(status, encode(body)))
      const wrapper = await mountPage()
      await generate(wrapper, ANALYTICS)

      expect(errorText(wrapper)).toBe(message)
      expect(fileDownload).not.toHaveBeenCalled()
    }
  )

  it('rethrows an analytics failure that has no response', async () => {
    const failure = networkFailure()
    analytics.mockRejectedValue(failure)
    const wrapper = await mountPage()
    await generate(wrapper, ANALYTICS)

    expect(pageErrors).toEqual([failure])
  })

  it('lets a non-JSON analytics error body escape and leaves the button locked', async () => {
    analytics.mockRejectedValue(
      networkErrorFromServer(504, new TextEncoder().encode('<html>').buffer)
    )
    const wrapper = await mountPage()
    await generate(wrapper, ANALYTICS)

    expect(pageErrors).toHaveLength(1)
    expect(pageErrors[0]).toBeInstanceOf(SyntaxError)
    expect(
      wrapper.get(`[data-testid="${ANALYTICS}"]`).attributes()
    ).toHaveProperty('disabled')
  })

  it('exports the telecom rows', async () => {
    telecom.mockResolvedValue({
      data: [ROW],
    })
    const wrapper = await mountPage()
    await generate(wrapper, TELECOM)

    const [filename, rows] = vi.mocked(exportToCsv).mock.calls[0]
    expect(filename).toMatch(/^Acme_Telecom_Report_/)
    expect(rows).toEqual([ROW])
  })

  it('reports an empty telecom result', async () => {
    telecom.mockResolvedValue({ data: [] })
    const wrapper = await mountPage()
    await generate(wrapper, TELECOM)

    expect(errorText(wrapper)).toBe(
      'Unable to find any data that meets your request'
    )
    expect(exportToCsv).not.toHaveBeenCalled()
  })

  it('shows the generic message when the telecom report fails', async () => {
    telecom.mockRejectedValue(networkErrorFromServer(500, { err: 'db down' }))
    const wrapper = await mountPage()
    await generate(wrapper, TELECOM)

    expect(errorText(wrapper)).toBe(GENERIC)
  })
})
