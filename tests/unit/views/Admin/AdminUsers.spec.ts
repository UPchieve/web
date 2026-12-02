import { enableAutoUnmount, flushPromises, shallowMount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routeLocationKey, routerKey } from 'vue-router'
import AdminUsers from '@/views/Admin/AdminUsers.vue'
import PageControl from '@/components/Admin/PageControl.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import NetworkService from '@/services/NetworkService'

const replace = vi.fn()
const volunteerOrg = { key: 'vol-b', name: 'Vol B', displayName: 'Volunteer B' }

async function mountPage(query: Record<string, string> = {}) {
  const route = { query }
  const router = { replace }
  const wrapper = shallowMount(AdminUsers, {
    attachTo: document.body,
    global: {
      mocks: { $route: route, $router: router },
      provide: {
        [routeLocationKey as symbol]: route,
        [routerKey as symbol]: router,
      },
    },
  })
  await flushPromises()
  return wrapper
}

enableAutoUnmount(afterEach)

describe('AdminUsers', () => {
  let adminGetUsers: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.clearAllMocks()
    adminGetUsers = vi
      .spyOn(NetworkService, 'adminGetUsers')
      .mockResolvedValue({ data: { users: [], isLastPage: false } } as never)
    vi.spyOn(NetworkService, 'adminGetStudentPartners').mockResolvedValue({
      data: { partnerOrgs: [] },
    } as never)
    vi.spyOn(NetworkService, 'adminGetVolunteerPartners').mockResolvedValue({
      data: { partnerOrgs: [volunteerOrg] },
    } as never)
  })

  it('does not search when the route has no search fields', async () => {
    await mountPage({ page: '2' })
    expect(adminGetUsers).not.toHaveBeenCalled()
  })

  it('searches on load with the fields from the route query', async () => {
    await mountPage({ page: '2', userId: 'u1', school: 'Lincoln' })
    expect(adminGetUsers).toHaveBeenCalledWith({
      userId: 'u1',
      firstName: '',
      lastName: '',
      email: '',
      partnerOrg: '',
      school: 'Lincoln',
      page: '2',
    })
  })

  it('writes a changed search to the route but skips a repeat of the route query', async () => {
    const same = {
      page: '1',
      userId: 'u1',
      firstName: '',
      lastName: '',
      email: '',
      partnerOrg: '',
      school: '',
    }
    await mountPage(same)
    expect(replace).not.toHaveBeenCalled()

    await mountPage({ userId: 'u1' })
    expect(replace).toHaveBeenCalledWith({
      path: '/admin/users',
      query: expect.objectContaining({ userId: 'u1', page: '1' }),
    })
  })

  it('Search sends the typed fields and the picked partner org', async () => {
    const wrapper = await mountPage()
    await wrapper.get('#user-id').setValue('u9')
    wrapper
      .findComponent(FormSelect)
      .vm.$emit('update:modelValue', volunteerOrg)
    await wrapper.get('button.uc-form-button').trigger('click')
    await flushPromises()
    expect(adminGetUsers).toHaveBeenLastCalledWith(
      expect.objectContaining({ userId: 'u9', partnerOrg: 'vol-b', page: '1' })
    )
  })

  it('searches when Enter is pressed in an input', async () => {
    const wrapper = await mountPage()
    const input = wrapper.get('#user-id')
    await input.trigger('keydown', { key: 'a' })
    expect(adminGetUsers).not.toHaveBeenCalled()
    await input.trigger('keydown', { key: 'Enter' })
    expect(adminGetUsers).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['nextPage', '3'],
    ['previousPage', '1'],
  ])('%s searches page %s', async (event, expected) => {
    const wrapper = await mountPage({ page: '2', userId: 'u1' })
    wrapper.findAllComponents(PageControl)[0].vm.$emit(event)
    await flushPromises()
    expect(adminGetUsers).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: expected })
    )
  })
})
