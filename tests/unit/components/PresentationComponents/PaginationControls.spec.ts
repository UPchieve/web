import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import PaginationControls from '@/components/PresentationComponents/PaginationControls.vue'
import { useAppStore } from '@/stores/app'

let wrapper: VueWrapper | undefined

async function mountPager(
  currentPage: number,
  totalPages: number,
  { mobile = false, attach = false } = {}
) {
  useAppStore().mobileModeChange(mobile)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/list', component: { template: '<div />' } }],
  })
  await router.push({
    path: '/list',
    query: { sort: 'oldest', page: currentPage },
  })
  wrapper = mount(PaginationControls, {
    props: { currentPage, totalPages },
    global: { plugins: [router] },
    ...(attach ? { attachTo: document.body } : {}),
  })
  return wrapper
}

function slots(pager: VueWrapper) {
  return pager
    .findAll('.pagination > *')
    .slice(1, -1)
    .map((slot) => slot.text())
}

function pageLink(pager: VueWrapper, page: number) {
  const link = pager
    .findAll('a')
    .find((candidate) => candidate.text() === String(page))
  if (!link) throw new Error(`No link for page ${page}`)
  return link
}

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})

describe('PaginationControls', () => {
  describe('page numbers on desktop', () => {
    it('shows every page when there are 6 or fewer', async () => {
      expect(slots(await mountPager(1, 6))).toEqual([
        '1',
        '2',
        '3',
        '4',
        '5',
        '6',
      ])
    })

    it('shows the first pages and the last near the start', async () => {
      expect(slots(await mountPager(1, 10))).toEqual([
        '1',
        '2',
        '3',
        '4',
        '…',
        '10',
      ])
    })

    it('shows the current page and the next between gaps in the middle', async () => {
      expect(slots(await mountPager(5, 10))).toEqual([
        '1',
        '…',
        '5',
        '6',
        '…',
        '10',
      ])
    })

    it('shows the first page and the last pages near the end', async () => {
      expect(slots(await mountPager(10, 10))).toEqual([
        '1',
        '…',
        '7',
        '8',
        '9',
        '10',
      ])
    })
  })

  it('shows one fewer slot on mobile', async () => {
    expect(slots(await mountPager(5, 10, { mobile: true }))).toEqual([
      '1',
      '…',
      '5',
      '…',
      '10',
    ])
  })

  it('marks only the current page as current', async () => {
    const pager = await mountPager(2, 4)

    expect(pageLink(pager, 2).attributes('aria-current')).toBe('page')
    expect(pager.findAll('[aria-current]').map((link) => link.text())).toEqual([
      '2',
    ])
  })

  it('links each page to the same list with that page in the URL', async () => {
    const pager = await mountPager(3, 7)

    expect(pager.get('[aria-label="Previous page"]').attributes('href')).toBe(
      '/list?sort=oldest&page=2'
    )
    expect(pageLink(pager, 7).attributes('href')).toBe(
      '/list?sort=oldest&page=7'
    )
    expect(pager.get('[aria-label="Next page"]').attributes('href')).toBe(
      '/list?sort=oldest&page=4'
    )
  })

  it('disables Previous on the first page', async () => {
    const previous = (await mountPager(1, 4)).get(
      '[aria-label="Previous page"]'
    )

    expect(previous.attributes('aria-disabled')).toBe('true')
    expect(previous.attributes('href')).toBeUndefined()
  })

  it('disables Next on the last page', async () => {
    const next = (await mountPager(4, 4)).get('[aria-label="Next page"]')

    expect(next.attributes('aria-disabled')).toBe('true')
    expect(next.attributes('href')).toBeUndefined()
  })

  it('reports Previous and Next clicks', async () => {
    const pager = await mountPager(3, 7)

    await pager.get('[aria-label="Previous page"]').trigger('click')
    await pager.get('[aria-label="Next page"]').trigger('click')

    expect(pager.emitted('change')).toEqual([
      [2, 'previous'],
      [4, 'next'],
    ])
  })

  it('reports a clicked page number', async () => {
    const pager = await mountPager(1, 10)

    await pageLink(pager, 10).trigger('click')

    expect(pager.emitted('change')).toEqual([[10, 'number']])
  })

  it('does not report a click on the open page', async () => {
    const pager = await mountPager(3, 7)

    await pageLink(pager, 3).trigger('click')

    expect(pager.emitted('change')).toBeUndefined()
  })

  it('keeps focus on the pressed page after it opens', async () => {
    const pager = await mountPager(3, 7, { attach: true })
    const pressed = pageLink(pager, 4)
    ;(pressed.element as HTMLAnchorElement).focus()

    await pressed.trigger('click')
    await flushPromises()
    await pager.setProps({ currentPage: 4 })

    expect(document.activeElement?.textContent?.trim()).toBe('4')
  })
})
