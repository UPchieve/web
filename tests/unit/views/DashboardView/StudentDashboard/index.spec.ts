import { beforeEach, describe, expect, test } from 'vitest'
import DashboardBanner from '@/views/DashboardView/DashboardBanner.vue'
import StudentDashboard from '@/views/DashboardView/StudentDashboard/index.vue'
import SubjectSelection from '@/views/DashboardView/StudentDashboard/SubjectSelection/index.vue'
import SecondaryEmailModal from '@/views/SecondaryEmailModal.vue'
import { shallowMount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { useAppModalStore } from '@/stores/app/modal'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useSessionStore } from '@/stores/session'
import { useUserStore } from '@/stores/user'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'

type Overrides = {
  featureFlags?: {
    state?: {
      toggleFlags?: Record<string, boolean>
      payloadFlags?: Record<string, string>
    }
  }
  session?: Record<string, unknown>
  user?: { state?: { user?: Record<string, unknown> } }
}

const getWrapper = (overrides: Overrides = {}) => {
  const flags = useFeatureFlagsStore()
  Object.assign(flags.toggleFlags, overrides.featureFlags?.state?.toggleFlags)
  Object.assign(flags.payloadFlags, overrides.featureFlags?.state?.payloadFlags)
  useSessionStore().$patch(overrides.session ?? {})
  useUserStore().setUser({
    pastSessions: [],
    studentAssignments: [],
    gradeLevel: '8th',
    ...(overrides.user?.state?.user ?? {}),
  })

  return shallowMount(StudentDashboard)
}

describe('StudentDashboard', () => {
  beforeEach(() => {
    localStorage.clear()
    useAppModalStore().hide()
  })
  test('layout without assignments', () => {
    const wrapper = getWrapper()
    expect(wrapper.classes('student-dashboard')).toBe(true)

    const banner = wrapper.findComponent(DashboardBanner)
    expect(banner.exists()).toBe(true)

    const selection = wrapper.findComponent(SubjectSelection)
    expect(selection.exists()).toBe(true)
  })

  test('shows grade level card if student has no grade level and there are no assignments', () => {
    const wrapper = getWrapper({
      user: { state: { user: { gradeLevel: null } } },
    })
    expect(wrapper.classes('student-dashboard')).toBe(true)
    const gradeLevelComponent = wrapper.find(
      '[data-testid="grade-level-select"]'
    )
    expect(gradeLevelComponent.exists()).toBe(true)
  })

  test('shows the college session modal after a new student dismisses onboarding', async () => {
    getWrapper({
      session: { isFirstDashboardVisit: true },
      user: {
        state: {
          user: { pastSessions: [] },
        },
      },
      featureFlags: {
        state: {
          toggleFlags: {
            [POSTHOG_FEATURE_FLAGS.AUTO_START_COLLEGE_SESSION]: true,
          },
          payloadFlags: {
            [POSTHOG_FEATURE_FLAGS.AUTO_START_COLLEGE_SESSION]: 'collegePrep',
          },
        },
      },
    })

    useSessionStore().firstDashboardVisit(false)
    await nextTick()

    const modalStore = useAppModalStore()
    expect(modalStore.component).toBe('StartCollegeSessionModal')
    expect(modalStore.modalTemplateProps).toEqual({
      showTemplateButtons: false,
      sessionTopic: 'collegePrep',
    })
  })

  test('does not show the college session modal to a returning student', async () => {
    getWrapper({
      session: { isFirstDashboardVisit: true },
      user: {
        state: {
          user: { pastSessions: [{ id: 'past-session' }] },
        },
      },
      featureFlags: {
        state: {
          toggleFlags: {
            [POSTHOG_FEATURE_FLAGS.AUTO_START_COLLEGE_SESSION]: true,
          },
          payloadFlags: {
            [POSTHOG_FEATURE_FLAGS.AUTO_START_COLLEGE_SESSION]: 'collegePrep',
          },
        },
      },
    })

    useSessionStore().firstDashboardVisit(false)
    await nextTick()

    expect(useAppModalStore().component).toBeNull()
  })

  test('does not show the secondary email modal before the first session', () => {
    const wrapper = getWrapper({
      session: { isFirstDashboardVisit: true },
      user: {
        state: {
          user: {
            email: 'student@school.edu',
            pastSessions: [],
            proxyEmail: null,
          },
        },
      },
      featureFlags: {
        state: {
          toggleFlags: {
            [POSTHOG_FEATURE_FLAGS.SECONDARY_EMAIL_ON_PROFILE_PAGE]: true,
          },
        },
      },
    })

    expect(wrapper.findComponent(SecondaryEmailModal).exists()).toBe(false)
  })

  test('shows the secondary email modal after the first session', () => {
    const wrapper = getWrapper({
      session: { hadASession: true },
      user: {
        state: {
          user: {
            email: 'student@school.edu',
            pastSessions: [{ id: 'first-session' }],
            proxyEmail: null,
          },
        },
      },
      featureFlags: {
        state: {
          toggleFlags: {
            [POSTHOG_FEATURE_FLAGS.SECONDARY_EMAIL_ON_PROFILE_PAGE]: true,
          },
        },
      },
    })

    expect(wrapper.findComponent(SecondaryEmailModal).exists()).toBe(true)
  })
})
