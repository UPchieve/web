import { describe, expect, it } from 'vitest'
import { mount, shallowMount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useNthsStore } from '@/stores/nths'
import { useUserStore } from '@/stores/user'
import VolunteerDashboard from '@/views/DashboardView/VolunteerDashboard/index.vue'
import LargeButton from '@/components/LargeButton.vue'
import NameChapterCard from '@/views/DashboardView/VolunteerDashboard/NameChapterCard.vue'

const FUTURE = '2999-01-01T00:00:00.000Z'
const approved = {
  NTHSCandidateApplicationStatus: 'approved',
  approvalExpiresAt: FUTURE,
}

function mountDashboard(nths: Record<string, unknown>, isOnboarded = true) {
  setActivePinia(createPinia())
  useUserStore().setUser({
    id: 'u1',
    isApproved: true,
    isOnboarded,
    trainingCourses: { upchieve101: {} },
  })
  Object.assign(useNthsStore(), { NTHSGroups: [], ...nths })
  return shallowMount(VolunteerDashboard)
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
    expect(mountCard(null).text()).not.toContain('runs out')
  })

  it('links to Headquarters', () => {
    const button = mountCard(null).findComponent(LargeButton)
    expect(button.props('routeTo')).toBe('/groups/create')
  })
})
