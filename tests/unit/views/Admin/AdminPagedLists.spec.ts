import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AdminIneligibleStudents from '@/views/Admin/AdminIneligibleStudents.vue'
import AdminPendingVolunteers from '@/views/Admin/AdminPendingVolunteers.vue'
import PageControl from '@/components/Admin/PageControl.vue'
import NetworkService from '@/services/NetworkService'

const pageControlStub = defineComponent({
  props: ['page', 'isFirstPage', 'isLastPage'],
  emits: ['nextPage', 'previousPage'],
  setup:
    (_props, { emit }) =>
    () =>
      h('div', [
        h('button', {
          'data-testid': 'next',
          onClick: () => emit('nextPage'),
        }),
        h('button', {
          'data-testid': 'previous',
          onClick: () => emit('previousPage'),
        }),
      ]),
})

const views = [
  {
    name: 'AdminIneligibleStudents',
    component: AdminIneligibleStudents,
    path: '/admin/ineligible-students',
    fetch: () => vi.spyOn(NetworkService, 'adminGetIneligibleStudents'),
    body: (isLastPage: boolean) => ({ ineligibleStudents: [], isLastPage }),
  },
  {
    name: 'AdminPendingVolunteers',
    component: AdminPendingVolunteers,
    path: '/admin/volunteers/review',
    fetch: () => vi.spyOn(NetworkService, 'adminGetVolunteersToReview'),
    body: (isLastPage: boolean) => ({ volunteers: [], isLastPage }),
  },
]

describe.each(views)('$name', ({ component, path, fetch, body }) => {
  let get: ReturnType<typeof fetch>

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:rest(.*)*', component: { template: '<div />' } }],
  })
  let replace: ReturnType<typeof vi.spyOn>

  async function mountView(query: { page?: string } = {}) {
    await router.push({ path, query })
    replace.mockClear()
    const wrapper = mount(component, {
      global: { plugins: [router], stubs: { PageControl: pageControlStub } },
    })
    await flushPromises()
    return wrapper
  }

  beforeEach(() => {
    replace = vi.spyOn(router, 'replace')
    get = fetch()
    get.mockResolvedValue({ data: body(false) } as never)
  })

  it.each([
    { query: {}, page: 1 },
    { query: { page: '3' }, page: 3 },
    { query: { page: 'abc' }, page: 1 },
  ])('loads page $page for query $query', async ({ query, page }) => {
    const wrapper = await mountView(query)
    expect(get).toHaveBeenCalledWith(page)
    expect(replace).toHaveBeenCalledWith({ path, query: { page } })
    expect(wrapper.findComponent(PageControl).props('page')).toBe(page)
  })

  it('passes the last-page flag to the page control', async () => {
    get.mockResolvedValue({ data: body(true) } as never)
    const wrapper = await mountView()
    expect(wrapper.findComponent(PageControl).props('isLastPage')).toBe(true)
    expect(wrapper.findComponent(PageControl).props('isFirstPage')).toBe(true)
  })

  it.each([
    { button: 'next', start: '2', page: 3 },
    { button: 'previous', start: '2', page: 1 },
  ])('$button button loads page $page', async ({ button, start, page }) => {
    const wrapper = await mountView({ page: start })
    await wrapper.find(`[data-testid="${button}"]`).trigger('click')
    await flushPromises()
    expect(get).toHaveBeenLastCalledWith(page)
    expect(replace).toHaveBeenLastCalledWith({ path, query: { page } })
  })
})
