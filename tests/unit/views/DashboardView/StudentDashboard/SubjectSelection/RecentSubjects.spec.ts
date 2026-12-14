import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import RecentSubjects from '@/views/DashboardView/StudentDashboard/SubjectSelection/RecentSubjects.vue'
import AnalyticsService from '@/services/AnalyticsService'
import { useUserStore } from '@/stores/user'
import { useSubjectsStore } from '@/stores/subjects'
import { useAppModalStore } from '@/stores/app/modal'
import { EVENTS } from '@/consts'

const makeRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:path(.*)*', component: { template: '<div />' } }],
  })

function mountWithSubjects() {
  useUserStore().setUser({ latestRequestedSubjects: ['algebraOne'] })
  useSubjectsStore().$patch({
    subjects: {
      algebraOne: {
        name: 'algebraOne',
        displayName: 'Algebra 1',
        topicName: 'math',
        topicIconLink: 'https://x/math.svg',
      },
    },
  } as never)
  const router = makeRouter()
  return {
    router,
    wrapper: mount(RecentSubjects, { global: { plugins: [router] } }),
  }
}

describe('RecentSubjects', () => {
  beforeEach(() => {
    vi.spyOn(AnalyticsService, 'captureEvent').mockImplementation(() => {})
  })

  it('lists the college journey card and each recent subject', () => {
    const { wrapper } = mountWithSubjects()
    const cards = wrapper.findAll('[data-testid="recent-subject-card"]')
    expect(cards.map((c) => c.text())).toEqual([
      'Your Path to College',
      'Algebra 1',
    ])
  })

  it('sends the college journey card to /journeys', async () => {
    const { wrapper, router } = mountWithSubjects()
    await wrapper
      .findAll('[data-testid="recent-subject-card"]')[0]
      .trigger('click')
    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
      EVENTS.GUIDED_JOURNEY_BANNER_CLICKED
    )
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/journeys')
  })

  it('opens the subject modal for a recent subject', async () => {
    const { wrapper } = mountWithSubjects()
    await wrapper
      .findAll('[data-testid="recent-subject-card"]')[1]
      .trigger('click')
    const modal = useAppModalStore()
    expect(modal.component).toBe('SubjectSelectionModal')
    expect(modal.modalTemplateProps).toEqual({
      topic: 'math',
      title: 'Algebra 1',
      svg: 'https://x/math.svg',
      preSelectedSubtopic: 'algebraOne',
    })
  })
})
