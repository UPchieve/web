import { beforeEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'
import ProgressReportSubjectSidebar from '@/components/ProgressReportSubjectSidebar.vue'
import ActivityDot from '@/components/ActivityDot.vue'
import { useAppStore } from '@/stores/app'
import { useAppSidebarStore } from '@/stores/app/sidebar'
import { useSubjectsStore } from '@/stores/subjects'

const subjectsToDisplay = [
  {
    subject: 'algebraOne',
    overallGrade: 90,
    totalUnreadReports: 0,
    latestReportCreatedAt: '2024-01-01T00:00:00.000Z',
  },
  {
    subject: 'integratedMath',
    overallGrade: 70,
    totalUnreadReports: 2,
    latestReportCreatedAt: '2024-01-02T00:00:00.000Z',
  },
]

beforeEach(() => {
  setActivePinia(createPinia())
  useSubjectsStore().$patch({
    subjects: {
      algebraOne: { name: 'algebraOne', displayName: 'Algebra 1' },
      integratedMath: {
        name: 'integratedMath',
        displayName: 'Integrated Math',
      },
    },
  } as never)
})

async function mountSidebar() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:path(.*)*', component: { template: '<div />' } }],
  })
  const replace = vi.spyOn(router, 'replace')
  await router.push('/sessions/progress/algebra-one')
  const wrapper = mount(ProgressReportSubjectSidebar, {
    props: { subjectsToDisplay },
    global: { plugins: [router] },
  })
  return { wrapper, replace }
}

it('shows the grade, or an activity dot when reports are unread', async () => {
  const { wrapper } = await mountSidebar()
  const rows = wrapper.findAll('[data-testid="progress-report-subject"]')

  expect(rows[0].text()).toContain('Algebra 1')
  expect(rows[0].text()).toContain('90%')
  expect(rows[1].text()).not.toContain('70%')
  expect(rows[0].findComponent(ActivityDot).exists()).toBe(false)
  expect(rows[1].findComponent(ActivityDot).exists()).toBe(true)
})

it.each([
  { mobileMode: false, collapses: false },
  { mobileMode: true, collapses: true },
])(
  'navigates to the clicked subject and collapses the sidebar when mobileMode is $mobileMode',
  async ({ mobileMode, collapses }) => {
    useAppStore().mobileMode = mobileMode
    useAppSidebarStore().isCollapsed = false
    const { wrapper, replace } = await mountSidebar()

    await wrapper
      .findAll('[data-testid="progress-report-subject"]')[1]
      .trigger('click')
    await flushPromises()

    expect(replace).toHaveBeenCalledWith('/sessions/progress/integrated-math')
    expect(useAppSidebarStore().isCollapsed).toBe(collapses)
  }
)
