import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import AdminSchoolDetail from '@/views/Admin/AdminSchoolDetail.vue'
import AdminEditSchool from '@/views/Admin/AdminEditSchool.vue'
import NetworkService from '@/services/NetworkService'

const { route, go } = vi.hoisted(() => ({
  route: { params: { schoolId: 'school-1' } },
  go: vi.fn(),
}))
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: () => route,
  useRouter: () => ({ go }),
}))

let updateApproval: ReturnType<typeof vi.spyOn>
let updatePartner: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  vi.spyOn(NetworkService, 'adminGetSchool').mockResolvedValue({
    data: {
      school: {
        id: 'school-1',
        name: 'Central High',
        city: 'Austin',
        state: 'TX',
        isAdminApproved: false,
        isPartner: true,
      },
    },
  } as never)
  updateApproval = vi
    .spyOn(NetworkService, 'adminUpdateSchoolApproval')
    .mockResolvedValue(undefined as never)
  updatePartner = vi
    .spyOn(NetworkService, 'adminUpdateSchoolPartnerStatus')
    .mockResolvedValue(undefined as never)
})

afterEach(() => {
  vi.restoreAllMocks()
})

async function mountPage() {
  const wrapper = mount(AdminSchoolDetail, {
    global: {
      mocks: { $route: route, $router: { go } },
      stubs: { AdminEditSchool: true },
    },
  })
  await flushPromises()
  return wrapper
}

async function toggle(
  wrapper: Awaited<ReturnType<typeof mountPage>>,
  id: string,
  checked: boolean
) {
  const checkbox = wrapper.get(`#${id}`)
  ;(checkbox.element as HTMLInputElement).checked = checked
  await checkbox.trigger('change')
  await flushPromises()
}

it('loads the school named in the route', async () => {
  const wrapper = await mountPage()
  expect(NetworkService.adminGetSchool).toHaveBeenCalledWith('school-1')
  expect(wrapper.text()).toContain('Central High')
})

it('sends the approval change', async () => {
  const wrapper = await mountPage()
  await toggle(wrapper, 'toggleSchoolApproved', true)
  expect(updateApproval).toHaveBeenCalledWith({
    schoolId: 'school-1',
    isApproved: true,
  })
})

it('sends the partner change', async () => {
  const wrapper = await mountPage()
  await toggle(wrapper, 'togglePartnerSchool', false)
  expect(updatePartner).toHaveBeenCalledWith({
    schoolId: 'school-1',
    isPartner: false,
  })
  expect(wrapper.text()).not.toContain('There was an error')
})

it('shows an error when the partner change fails', async () => {
  updatePartner.mockRejectedValue(new Error('boom'))
  const wrapper = await mountPage()
  await toggle(wrapper, 'togglePartnerSchool', false)
  expect(wrapper.text()).toContain(
    "There was an error updating the school's partner status"
  )
})

it('swaps the details for the edit form', async () => {
  const wrapper = await mountPage()
  await wrapper.get('button').trigger('click')
  expect(wrapper.findComponent(AdminEditSchool).exists()).toBe(true)
  expect(wrapper.text()).not.toContain('Back')
})

it('goes back in history', async () => {
  const wrapper = await mountPage()
  await wrapper.get('.page-control__back-button').trigger('click')
  expect(go).toHaveBeenCalledWith(-1)
})
