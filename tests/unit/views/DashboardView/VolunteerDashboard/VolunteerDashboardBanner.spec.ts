import VolunteerDashboardBanner from '@/views/DashboardView/VolunteerDashboard/VolunteerDashboardBanner.vue'
import type NetworkService from '@/services/NetworkService'
import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createStore } from 'vuex'

type VolunteerFacingStats = Awaited<
  ReturnType<typeof NetworkService.getVolunteerFacingStats>
>

function getWrapper(stats: VolunteerFacingStats | null = null) {
  const store = createStore({
    modules: {
      volunteer: {
        namespaced: true,
        state: { stats },
      },
    },
  })
  return mount(VolunteerDashboardBanner, {
    global: { plugins: [store] },
  })
}

// give back the text value of each stat in an array ordered in the
// order in which it appears
function statTexts(wrapper: ReturnType<typeof getWrapper>) {
  return wrapper.findAll('[data-testid^="stat-"]').map((stat) => stat.text())
}

describe('VolunteerDashboardBanner', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-15T12:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows no stats before any have loaded', () => {
    const wrapper = getWrapper()

    expect(statTexts(wrapper)).toEqual([])
  })

  it('shows students helped this year and active sessions', () => {
    const wrapper = getWrapper({
      studentsServedThisYear: 12,
      ongoingSessions: 5,
    })

    expect(statTexts(wrapper)).toEqual([
      '12 students helped in 2026',
      '5 active sessions',
    ])
  })

  it('formats students helped with thousands separators', () => {
    const wrapper = getWrapper({
      studentsServedThisYear: 1_234_567,
      ongoingSessions: 5,
    })

    expect(statTexts(wrapper)[0]).toBe('1,234,567 students helped in 2026')
  })

  it('hides students helped when it is zero', () => {
    const wrapper = getWrapper({
      studentsServedThisYear: 0,
      ongoingSessions: 3,
    })

    expect(statTexts(wrapper)).toEqual(['3 active sessions'])
  })

  it('hides students helped when it is missing', () => {
    const wrapper = getWrapper({ ongoingSessions: 7 })

    expect(statTexts(wrapper)).toEqual(['7 active sessions'])
  })
})
