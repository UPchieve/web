import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import AdminSessionReview from '@/views/Admin/AdminSessionReview.vue'
import SessionsList from '@/components/Admin/SessionsList.vue'
import NetworkService from '@/services/NetworkService'

const { route, replace } = vi.hoisted(() => ({
  route: { query: {} as Record<string, string | undefined> },
  replace: vi.fn(),
}))
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: () => route,
  useRouter: () => ({ replace }),
}))

const PageControlStub = defineComponent({
  emits: ['nextPage', 'previousPage'],
  setup:
    (_props, { emit }) =>
    () =>
      h('div', [
        h('button', { 'data-testid': 'next', onClick: () => emit('nextPage') }),
        h('button', {
          'data-testid': 'previous',
          onClick: () => emit('previousPage'),
        }),
      ]),
})

let getSessions: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  route.query = {}
  replace.mockClear()
  getSessions = vi
    .spyOn(NetworkService, 'adminGetSessionsToReview')
    .mockResolvedValue({
      data: { sessions: [{ id: 's1' }], isLastPage: false },
    } as never)
})

afterEach(() => {
  vi.restoreAllMocks()
})

async function mountPage() {
  const wrapper = mount(AdminSessionReview, {
    global: {
      mocks: { $route: route, $router: { replace } },
      stubs: {
        AdminReviewTabs: true,
        PageControl: PageControlStub,
        SessionsList: true,
      },
    },
  })
  await flushPromises()
  return wrapper
}

it.each([
  { query: {}, page: 1, name: '' },
  { query: { page: '3', studentFirstName: 'Ann' }, page: 3, name: 'Ann' },
  { query: { page: 'abc' }, page: 1, name: '' },
])('starts from the URL query $query', async ({ query, page, name }) => {
  route.query = query
  await mountPage()
  expect(getSessions).toHaveBeenCalledWith(page, name)
  expect(replace).toHaveBeenCalledWith({
    path: '/admin/sessions/review',
    query: { page, studentFirstName: name },
  })
})

it('shows the fetched sessions', async () => {
  const wrapper = await mountPage()
  expect(wrapper.findComponent(SessionsList).props('sessions')).toEqual([
    { id: 's1' },
  ])
})

it('filters from page 1', async () => {
  route.query = { page: '4' }
  const wrapper = await mountPage()
  await wrapper.get('#studentFirstName').setValue('Bob')
  await wrapper.get('button.uc-form-button').trigger('click')
  expect(getSessions).toHaveBeenLastCalledWith(1, 'Bob')
})

it('pages forward and back', async () => {
  route.query = { page: '2' }
  const wrapper = await mountPage()
  await wrapper.get('[data-testid="next"]').trigger('click')
  await flushPromises()
  expect(getSessions).toHaveBeenLastCalledWith(3, '')
  await wrapper.get('[data-testid="previous"]').trigger('click')
  await flushPromises()
  expect(getSessions).toHaveBeenLastCalledWith(2, '')
})
