import AdminSchools from '@/views/Admin/AdminSchools.vue'
import FormInput from '@/components/FormInput.vue'
import SchoolListItem from '@/components/Admin/SchoolListItem.vue'
import NetworkService from '@/services/NetworkService'
import { networkErrorFromServer } from '../../helpers/network-error'
import { defineComponent, h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { route, replace, toastCreate, present } = vi.hoisted(() => ({
  route: { query: {} as Record<string, string> },
  replace: vi.fn(),
  toastCreate: vi.fn(),
  present: vi.fn(),
}))

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: () => route,
  useRouter: () => ({ replace }),
}))

vi.mock('@ionic/vue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@ionic/vue')>()),
  toastController: { create: toastCreate },
}))

const PageControlStub = defineComponent({
  props: { isFirstPage: Boolean },
  emits: ['nextPage', 'previousPage'],
  setup(props, { emit }) {
    return () =>
      h('div', [
        h(
          'span',
          { 'data-testid': 'is-first-page' },
          String(props.isFirstPage)
        ),
        h('button', {
          'data-testid': 'next-page',
          onClick: () => emit('nextPage'),
        }),
        h('button', {
          'data-testid': 'previous-page',
          onClick: () => emit('previousPage'),
        }),
      ])
  },
})

function schoolsResponse(page: number, isLastPage = false) {
  return {
    totalCount: 40,
    isLastPage,
    schools: [
      {
        id: `school-${page}`,
        name: `School ${page}`,
        city: 'Austin',
        state: 'TX',
        isAdminApproved: true,
        isPartner: false,
      },
    ],
  }
}

async function mountPage(query: Record<string, string> = {}) {
  route.query = query
  const wrapper = mount(AdminSchools, {
    shallow: true,
    global: {
      mocks: { $route: route, $router: { replace } },
      stubs: { PageControl: PageControlStub },
    },
  })
  await flushPromises()
  return wrapper
}

describe('AdminSchools', () => {
  let getSchools: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.clearAllMocks()
    toastCreate.mockResolvedValue({ present })
    getSchools = vi
      .spyOn(NetworkService, 'adminGetSchools')
      .mockImplementation((async ({ page }: { page: number }) =>
        schoolsResponse(page)) as never)
  })

  it('loads the page and filters from the URL query', async () => {
    const wrapper = await mountPage({
      page: '2',
      name: 'Lin',
      city: 'Austin',
      ncesId: '123',
      state: 'TX',
      isPartner: 'true',
    })

    const expected = {
      name: 'Lin',
      city: 'Austin',
      ncesId: '123',
      state: 'TX',
      isPartner: 'true',
      page: 2,
    }
    expect(getSchools).toHaveBeenCalledWith(expect.objectContaining(expected))
    expect(replace).toHaveBeenCalledWith({
      path: '/admin/schools',
      query: expected,
    })
    expect(wrapper.findAllComponents(SchoolListItem)).toHaveLength(1)
  })

  it('moves between pages', async () => {
    const wrapper = await mountPage()
    const isFirstPage = () =>
      wrapper.get('[data-testid="is-first-page"]').text()
    expect(isFirstPage()).toBe('true')

    await wrapper.get('[data-testid="next-page"]').trigger('click')
    await flushPromises()
    expect(getSchools).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2 })
    )
    expect(isFirstPage()).toBe('false')

    await wrapper.get('[data-testid="previous-page"]').trigger('click')
    await flushPromises()
    expect(getSchools).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1 })
    )
  })

  it('returns to page one when searching', async () => {
    const wrapper = await mountPage({ page: '3' })

    await wrapper.findAllComponents(FormInput)[0].setValue('Lincoln')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(getSchools).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: 'Lincoln', page: 1 })
    )
  })

  it('shows a toast and the list stays empty when loading fails', async () => {
    getSchools.mockRejectedValue(networkErrorFromServer(500, { err: 'x' }))
    const wrapper = await mountPage()

    expect(toastCreate).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Failed to get schools.' })
    )
    expect(present).toHaveBeenCalled()
    expect(wrapper.findAllComponents(SchoolListItem)).toHaveLength(0)
  })
})
