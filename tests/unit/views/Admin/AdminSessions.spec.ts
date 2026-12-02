import { flushPromises, shallowMount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routeLocationKey, routerKey } from 'vue-router'
import AdminSessions from '@/views/Admin/AdminSessions.vue'
import PageControl from '@/components/Admin/PageControl.vue'
import NetworkService from '@/services/NetworkService'

const replace = vi.fn()

async function mountPage(query: Record<string, string> = {}) {
  const route = { query }
  const router = { replace }
  const wrapper = shallowMount(AdminSessions, {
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

describe('AdminSessions', () => {
  let adminGetSessions: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.clearAllMocks()
    adminGetSessions = vi
      .spyOn(NetworkService, 'adminGetSessions')
      .mockResolvedValue({ data: { sessions: [], isLastPage: false } } as never)
  })

  it('loads page 1 with the default filters', async () => {
    await mountPage()
    expect(adminGetSessions).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        minMessagesSent: 0,
        minSessionLength: 1,
        showBannedUsers: '',
        isReported: '',
      })
    )
  })

  it('takes the page and filters from the route query', async () => {
    await mountPage({
      page: '3',
      showBannedUsers: '1',
      minSessionLength: '10',
      studentRating: '4',
    })
    expect(adminGetSessions).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 3,
        showBannedUsers: '1',
        minSessionLength: 10,
        studentRating: '4',
      })
    )
  })

  it('writes the page and filters back to the route', async () => {
    await mountPage({ page: '2', studentRating: '5' })
    expect(replace).toHaveBeenCalledWith({
      path: '/admin/sessions',
      query: expect.objectContaining({ page: 2, studentRating: '5' }),
    })
  })

  it.each([
    ['nextPage', 3],
    ['previousPage', 1],
  ])('%s loads page %i', async (event, expected) => {
    const wrapper = await mountPage({ page: '2' })
    wrapper.findComponent(PageControl).vm.$emit(event)
    await flushPromises()
    expect(adminGetSessions).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: expected })
    )
  })

  it('Update sends the edited filters from page 1', async () => {
    const wrapper = await mountPage({ page: '4' })
    await wrapper.get('#student-rating').setValue('3')
    await wrapper.get('#show-banned-users').setValue(true)
    await wrapper.get('button.btn').trigger('click')
    await flushPromises()
    expect(adminGetSessions).toHaveBeenLastCalledWith(
      expect.objectContaining({
        page: 1,
        studentRating: '3',
        showBannedUsers: '1',
      })
    )
  })
})
