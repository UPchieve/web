import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { usePagination } from '@/composables/usePagination'

async function setup(url: string, initialItems: number[]) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: { template: '<div />' } }],
  })
  await router.push(url)
  const items = ref(initialItems)
  const itemsPerPage = ref(2)
  let pagination!: ReturnType<typeof usePagination<number>>
  mount(
    {
      setup() {
        pagination = usePagination(items, itemsPerPage)
        return () => null
      },
    },
    { global: { plugins: [router] } }
  )
  return { ...pagination, items, itemsPerPage, router }
}

describe('usePagination', () => {
  it('shows the items for the page in the URL', async () => {
    const { page, totalPages, visibleItems, router } = await setup(
      '/?page=2',
      [1, 2, 3, 4, 5]
    )
    expect(page.value).toBe(2)
    expect(totalPages.value).toBe(3)
    expect(visibleItems.value).toEqual([3, 4])

    await router.push('/?page=3')
    await flushPromises()

    expect(visibleItems.value).toEqual([5])
  })

  it('keeps the page while the list is empty', async () => {
    const { visibleItems, items, router } = await setup('/?page=2', [])

    items.value = [1, 2, 3]
    await flushPromises()

    expect(router.currentRoute.value.query.page).toBe('2')
    expect(visibleItems.value).toEqual([3])
  })

  it('moves to the last page when the page is too high', async () => {
    const { visibleItems, router } = await setup(
      '/?page=9&sort=name',
      [1, 2, 3]
    )
    await flushPromises()

    expect(router.currentRoute.value.query).toEqual({ page: '2', sort: 'name' })
    expect(visibleItems.value).toEqual([3])
  })

  it('moves to the last page when more items fit on a page', async () => {
    const { page, itemsPerPage } = await setup('/?page=3', [1, 2, 3, 4, 5])

    itemsPerPage.value = 4
    await flushPromises()

    expect(page.value).toBe(2)
  })
})
