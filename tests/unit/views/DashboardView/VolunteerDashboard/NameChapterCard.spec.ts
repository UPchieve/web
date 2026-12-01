import { describe, expect, it } from 'vitest'
import { mount, shallowMount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createStore } from 'vuex'
import { storeOptions } from '@/store'
import { useNthsStore } from '@/stores/nths'
import VolunteerDashboard from '@/views/DashboardView/VolunteerDashboard/index.vue'
import NameChapterCard from '@/views/DashboardView/VolunteerDashboard/NameChapterCard.vue'

const FUTURE = '2999-01-01T00:00:00.000Z'
const approved = {
  NTHSCandidateApplicationStatus: 'approved',
  approvalExpiresAt: FUTURE,
}

function mountDashboard(nths: Record<string, unknown>, isOnboarded = true) {
  const store = createStore({
    modules: {
      ...storeOptions.modules,
      user: {
        ...storeOptions.modules.user,
        state: {
          ...storeOptions.modules.user.state,
          user: {
            id: 'u1',
            isApproved: true,
            isOnboarded,
            trainingCourses: { upchieve101: {} },
          },
        },
      },
    },
  })
  Object.assign(useNthsStore(), { NTHSGroups: [], ...nths })
  return shallowMount(VolunteerDashboard, { global: { plugins: [store] } })
}

function mountCard(approvalExpiresAt: string | null) {
  setActivePinia(createPinia())
  Object.assign(useNthsStore(), { approvalExpiresAt })
  return mount(NameChapterCard, {
    global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
  })
}

describe('Name your chapter card', () => {
  it.each([
    ['an approved coach in no chapter', approved, true, true],
    ['an approved coach still onboarding', approved, false, true],
    ['a coach in a chapter', { ...approved, NTHSGroups: [{}] }, true, false],
  ])('%s: shown is %s', (_name, nths, isOnboarded, shown) => {
    const wrapper = mountDashboard(nths, isOnboarded)
    expect(wrapper.findComponent(NameChapterCard).exists()).toBe(shown)
  })

  it('shows the approval deadline when one is known', () => {
    expect(mountCard('2026-12-31T12:00:00.000Z').text()).toContain(
      'Your approval runs out December 31.'
    )
    const noDeadline = mountCard(null).text()
    expect(noDeadline).toContain("You're approved to start an NTHS chapter.")
    expect(noDeadline).not.toContain('runs out')
  })
})
