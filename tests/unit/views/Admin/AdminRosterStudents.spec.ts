import AdminRosterStudents from '@/views/Admin/AdminRosterStudents.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import NetworkService from '@/services/NetworkService'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import {
  networkErrorFromServer,
  networkFailure,
} from '../../helpers/network-error'

const ALPHA = {
  schoolName: 'Alpha High',
  schoolId: 'school-1',
  partnerKey: 'alpha',
  partnerSites: ['North', 'South'],
}
const BETA = {
  schoolName: 'Beta High',
  schoolId: 'school-2',
  partnerKey: 'beta',
}

async function mountPage() {
  const wrapper = mount(AdminRosterStudents, { shallow: true })
  await flushPromises()
  return wrapper
}

async function chooseFile(wrapper: Awaited<ReturnType<typeof mountPage>>) {
  const input = wrapper.get('input[type=file]')
  const files = new DataTransfer()
  files.items.add(new File(['email'], 'roster.csv', { type: 'text/csv' }))
  Object.defineProperty(input.element, 'files', { value: files.files })
  await input.trigger('change')
}

async function chooseSchool(
  wrapper: Awaited<ReturnType<typeof mountPage>>,
  school: typeof ALPHA | typeof BETA
) {
  await wrapper.findComponent(FormSelect).setValue(school)
}

describe('AdminRosterStudents', () => {
  let upload: MockInstance<typeof NetworkService.adminUploadRosterStudents>

  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(NetworkService, 'adminGetPartnerSchools').mockResolvedValue([
      ALPHA,
      BETA,
    ] as never)
    upload = vi.spyOn(NetworkService, 'adminUploadRosterStudents')
  })

  it('keeps submit disabled until a school and a file are chosen', async () => {
    const wrapper = await mountPage()
    const submit = () => wrapper.get('button[type=submit]')
    expect(submit().attributes('disabled')).toBeDefined()

    await chooseSchool(wrapper, ALPHA)
    await flushPromises()
    expect(submit().attributes('disabled')).toBeDefined()

    await chooseFile(wrapper)
    expect(submit().attributes('disabled')).toBeUndefined()
  })

  it('uploads the file with the school, partner key and site', async () => {
    upload.mockResolvedValue({
      created: [{ id: 'id-a', email: 'a@x.org', firstName: 'A' }],
      updated: [{ id: 'id-b', email: 'b@x.org' }],
      deactivated: [{ id: 'id-c', email: 'c@x.org' }],
      failed: [],
    })
    const wrapper = await mountPage()
    await chooseSchool(wrapper, ALPHA)
    await flushPromises()
    await wrapper.findAllComponents(FormSelect)[1].setValue('North')
    await chooseFile(wrapper)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    const formData: FormData = upload.mock.calls[0][0]
    expect(formData.get('schoolId')).toBe('school-1')
    expect(formData.get('partnerKey')).toBe('alpha')
    expect(formData.get('partnerSite')).toBe('North')
    expect((formData.get('studentsFile') as File).name).toBe('roster.csv')
    expect(wrapper.get('[role=alert]').text()).toBe(
      'Success!\nCreated: a@x.org\nUpdated: b@x.org\nDeactivated: c@x.org'
    )
  })

  it('warns about failed rows and resets the form', async () => {
    upload.mockResolvedValue({
      created: [],
      updated: [],
      deactivated: [],
      failed: [
        { email: 'a@x.org', firstName: 'A', reason: 'bad grade' },
        { email: 'b@x.org', firstName: 'B' },
      ],
    })
    const wrapper = await mountPage()
    await chooseSchool(wrapper, BETA)
    await chooseFile(wrapper)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    const message = wrapper.get('[role=alert]')
    expect(message.text()).toBe(
      'Warning!\nFailed: a@x.org (bad grade), b@x.org'
    )
    expect(message.classes()).toContain('alert-warning')
    expect(
      wrapper.get('button[type=submit]').attributes('disabled')
    ).toBeDefined()
  })

  it('shows the server error', async () => {
    upload.mockRejectedValue(
      networkErrorFromServer(500, { err: 'Missing required data.' })
    )
    const wrapper = await mountPage()
    await chooseSchool(wrapper, BETA)
    await chooseFile(wrapper)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    const message = wrapper.get('[role=alert]')
    expect(message.text()).toBe('Missing required data.')
    expect(message.classes()).toContain('alert-danger')
  })

  it('shows no message when the upload fails without a response', async () => {
    upload.mockRejectedValue(networkFailure())
    const wrapper = await mountPage()
    await chooseSchool(wrapper, BETA)
    await chooseFile(wrapper)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(upload).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[role=alert]').exists()).toBe(false)
  })
})
