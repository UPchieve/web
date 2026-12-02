import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import VolunteerDashboard from '@/views/DashboardView/VolunteerDashboard/index.vue'
import CrossIcon from '@/assets/heavy-cross.svg'
import AnalyticsService from '@/services/AnalyticsService'
import NetworkService from '@/services/NetworkService'
import { networkErrorFromServer } from '../../../helpers/network-error'
import config from '@/config'
import { EVENTS, POSTHOG_FEATURE_FLAGS } from '@/consts'
import { hasSeenShowOnlineStatusModal } from '@/services/BrowserStorageService'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useNthsStore } from '@/stores/nths'
import { useProductFlagsStore } from '@/stores/product-flags'
import { useSessionStore } from '@/stores/session'
import { useSubjectsStore } from '@/stores/subjects'
import { useUserStore } from '@/stores/user'

const FLAGS = POSTHOG_FEATURE_FLAGS
type Session = { subTopic: string; subjectDisplayName: string }

// Child stubs render a test id and a button that calls the close prop or the next task's action.
function stub(testid: string) {
  return defineComponent({
    props: [
      'closeModal',
      'notificationsCardWasDismissed',
      'sessionClickOverride',
      'nextTask',
      'typeOfMilestone',
      'teamName',
    ],
    emits: ['closeModal'],
    setup(props, { emit }) {
      return () =>
        h(
          'div',
          {
            'data-testid': testid,
            'data-dismissed': String(props.notificationsCardWasDismissed),
            'data-milestone': props.typeOfMilestone,
            'data-team': props.teamName,
          },
          [
            h('button', {
              'data-testid': 'stub-close',
              onClick: () =>
                props.closeModal ? props.closeModal() : emit('closeModal'),
            }),
            h('button', {
              'data-testid': 'stub-action',
              onClick: () => props.nextTask?.action(),
            }),
          ]
        )
    },
  })
}

const STUBS = {
  ListSessionsCard: stub('list-sessions-card'),
  ImpactSummaryCard: stub('impact-summary-card'),
  VolunteerDashboardBanner: stub('banner'),
  JoinedTeamModal: stub('joined-team-modal'),
  PhotoUploadModal: stub('photo-upload-modal'),
  VolunteerWelcomeModal: stub('welcome-modal'),
  ShareMilestoneModal: stub('milestone-modal'),
  NextTaskModal: stub('next-task-modal'),
  VolunteerShareInfoModal: stub('share-info-modal'),
  ShowOnlineStatusModal: stub('online-status-modal'),
}

const COMPLETE_BACKGROUND = { occupation: ['teacher'], country: ['US'] }

type Setup = {
  user?: Record<string, unknown>
  flags?: string[]
  variant?: string
  firstVisit?: boolean
  groupName?: string
  productFlags?: { loaded: boolean; dismissedAt?: string }
  subjects?: Record<string, unknown>
}

function mountDashboard({
  user = {},
  flags = [],
  variant,
  firstVisit,
  groupName,
  productFlags,
  subjects,
}: Setup = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useUserStore().setUser({
    id: 'coach-1',
    userType: 'volunteer',
    isApproved: true,
    isOnboarded: true,
    trainingCourses: { upchieve101: { progress: 0 } },
    certifications: {},
    ...user,
  })
  const featureFlags = useFeatureFlagsStore()
  for (const flag of flags)
    featureFlags.toggleFlags[flag as keyof typeof featureFlags.toggleFlags] =
      true as never
  if (variant)
    featureFlags.multivariantFlags[
      FLAGS.VOLUNTEER_MILESTONE_SHARING_STUDY as keyof typeof featureFlags.multivariantFlags
    ] = variant as never
  if (firstVisit) useSessionStore().firstDashboardVisit(true)
  if (groupName)
    useNthsStore().setNTHSGroups([{ groupInfo: { name: groupName } }] as never)
  if (productFlags) {
    const store = useProductFlagsStore()
    store.isLoaded = productFlags.loaded
    store.flags = { shareInfoModalDismissedAt: productFlags.dismissedAt }
  }
  if (subjects) useSubjectsStore().subjects = subjects as never
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:path(.*)*', component: { render: () => null } }],
  })
  const push = vi.spyOn(router, 'push').mockResolvedValue(undefined)
  const wrapper = mount(VolunteerDashboard, {
    global: { plugins: [router, pinia], stubs: STUBS },
  })
  return { wrapper, push }
}

const has = (wrapper: VueWrapper, testid: string) =>
  wrapper.find(`[data-testid="${testid}"]`).exists()
const clickTestId = (wrapper: VueWrapper, testid: string) =>
  wrapper.get(`[data-testid="${testid}"]`).trigger('click')
const text = (wrapper: VueWrapper, testid: string) =>
  wrapper.get(`[data-testid="${testid}"]`).text()
const actionTitles = (wrapper: VueWrapper, cardTestid: string) =>
  wrapper
    .get(`[data-testid="${cardTestid}"]`)
    .findAll('[data-testid$="-container"]')
    .map((el) => el.attributes('data-testid')!.replace('-container', ''))

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('Notification', { permission: 'default' })
  vi.spyOn(AnalyticsService, 'captureEvent').mockImplementation(() => {})
  vi.spyOn(AnalyticsService, 'registerVolunteer').mockImplementation(() => {})
  vi.spyOn(NetworkService, 'getPendingAsyncReviewCount').mockResolvedValue({
    count: 3,
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('layout', () => {
  it.each([
    [
      'approved and onboarded',
      {},
      [],
      ['list-sessions-card', 'impact-summary-card'],
      [
        'combined-checklist-card',
        'safety-screening',
        'onboarding-checklist-card',
      ],
    ],
    [
      'combined checklist, approved',
      { isOnboarded: false },
      [FLAGS.COMBINED_ONBOARDING_CHECKLIST],
      ['list-sessions-card', 'combined-checklist-card'],
      ['safety-screening', 'impact-summary-card'],
    ],
    [
      'combined checklist, not approved',
      { isApproved: false, isOnboarded: false },
      [FLAGS.COMBINED_ONBOARDING_CHECKLIST],
      ['combined-checklist-card'],
      ['list-sessions-card', 'safety-screening'],
    ],
    [
      'default, not approved',
      { isApproved: false, isOnboarded: false },
      [],
      ['safety-screening', 'onboarding-checklist-card'],
      ['list-sessions-card', 'combined-checklist-card'],
    ],
    [
      'default, approved not onboarded',
      { isOnboarded: false },
      [],
      ['onboarding-checklist-card'],
      ['safety-screening', 'list-sessions-card'],
    ],
  ])('%s', (_name, user, flags, shown, hidden) => {
    const { wrapper } = mountDashboard({ user, flags })
    const present = [...shown, ...hidden].filter((id) => has(wrapper, id))
    expect(present).toEqual(shown)
  })
})

describe('safety screening card', () => {
  const unapproved = { isApproved: false, isOnboarded: false }

  it.each([
    [undefined, 'Upload'],
    ['SUBMITTED', 'Waiting for review'],
    ['APPROVED', 'Completed'],
    ['REJECTED', 'different photo'],
  ])('photo ID status %s', (photoIdStatus, subtitle) => {
    const { wrapper } = mountDashboard({
      user: { ...unapproved, photoIdStatus },
    })
    expect(text(wrapper, 'Proof of identity-container')).toContain(subtitle)
  })

  describe('partner orgs', () => {
    const original = config.partnerKeysThatRequirePhotoId
    afterEach(() => {
      config.partnerKeysThatRequirePhotoId = original
    })

    it.each([
      ['keyed-org', 'Upload'],
      ['other-org', 'Completed'],
    ])('partner org %s', (volunteerPartnerOrg, subtitle) => {
      config.partnerKeysThatRequirePhotoId = ['keyed-org']
      const { wrapper } = mountDashboard({
        user: { ...unapproved, volunteerPartnerOrg, photoIdStatus: 'EMPTY' },
      })
      expect(text(wrapper, 'Proof of identity-container')).toContain(subtitle)
    })
  })

  it.each([
    [
      'photo approved before open background info',
      { photoIdStatus: 'APPROVED' },
      ['Proof of identity', 'Background information'],
    ],
    [
      'complete background info before rejected photo',
      { photoIdStatus: 'REJECTED', ...COMPLETE_BACKGROUND },
      ['Background information', 'Proof of identity'],
    ],
  ])('sorts %s', (_name, user, order) => {
    const { wrapper } = mountDashboard({ user: { ...unapproved, ...user } })
    expect(actionTitles(wrapper, 'safety-screening')).toEqual(order)
  })
})

describe('onboarding checklist card', () => {
  const onboarding = { isOnboarded: false }

  it.each([
    ['training complete', { hasCompletedVolunteerTraining: true }, 'Completed'],
    [
      'course started',
      { trainingCourses: { upchieve101: { progress: 10 } } },
      'In progress',
    ],
    ['course not started', {}, 'Go through our training'],
  ])('%s', (_name, user, subtitle) => {
    const { wrapper } = mountDashboard({ user: { ...onboarding, ...user } })
    expect(text(wrapper, 'Complete Intro to UPchieve-container')).toContain(
      subtitle
    )
  })

  it.each([
    [{ certifications: { algebraOne: { passed: true } } }, 'Completed'],
    [{ certifications: { upchieve101: { passed: true } } }, 'Pass at least'],
  ])('subject certification %j', (user, subtitle) => {
    const { wrapper } = mountDashboard({ user: { ...onboarding, ...user } })
    expect(text(wrapper, 'Unlock a subject-container')).toContain(subtitle)
  })

  it('lists a completed step before an in-progress one', () => {
    const { wrapper } = mountDashboard({
      user: {
        ...onboarding,
        trainingCourses: { upchieve101: { progress: 10 } },
        certifications: { algebraOne: { passed: true } },
      },
    })
    expect(actionTitles(wrapper, 'onboarding-checklist-card')).toEqual([
      'Unlock a subject',
      'Complete Intro to UPchieve',
    ])
  })
})

describe('combined checklist card actions', () => {
  it.each([
    ['Background information', '/background-information'],
    ['Complete Intro to UPchieve', '/training/course/upchieve101'],
    ['Unlock a subject', '/training'],
  ])('%s goes to %s', async (title, route) => {
    const { wrapper, push } = mountDashboard({
      user: { isOnboarded: false },
      flags: [FLAGS.COMBINED_ONBOARDING_CHECKLIST],
    })
    await clickTestId(wrapper, title)
    expect(push).toHaveBeenCalledWith(route)
  })

  it('Proof of identity opens the photo upload modal', async () => {
    const { wrapper } = mountDashboard({
      user: { isOnboarded: false },
      flags: [FLAGS.COMBINED_ONBOARDING_CHECKLIST],
    })
    await clickTestId(wrapper, 'Proof of identity')
    expect(has(wrapper, 'photo-upload-modal')).toBe(true)
    await wrapper
      .get('[data-testid="photo-upload-modal"] [data-testid="stub-close"]')
      .trigger('click')
    expect(has(wrapper, 'photo-upload-modal')).toBe(false)
  })
})

describe('essay review card', () => {
  const eligible = { subjects: ['applicationEssays'] }

  it.each([
    ['eligible', eligible, [FLAGS.VOLUNTEER_ASYNC_ESSAY_REVIEW], true],
    [
      'collegeList subject',
      { subjects: ['collegeList'] },
      [FLAGS.VOLUNTEER_ASYNC_ESSAY_REVIEW],
      true,
    ],
    ['flag off', eligible, [], false],
    [
      'other subjects',
      { subjects: ['algebraOne'] },
      [FLAGS.VOLUNTEER_ASYNC_ESSAY_REVIEW],
      false,
    ],
    ['no subjects', {}, [FLAGS.VOLUNTEER_ASYNC_ESSAY_REVIEW], false],
    [
      'not onboarded',
      { ...eligible, isOnboarded: false },
      [FLAGS.VOLUNTEER_ASYNC_ESSAY_REVIEW],
      false,
    ],
    [
      'complete ban',
      { ...eligible, banType: 'complete' },
      [FLAGS.VOLUNTEER_ASYNC_ESSAY_REVIEW],
      false,
    ],
    [
      'shadow ban',
      { ...eligible, banType: 'shadow' },
      [FLAGS.VOLUNTEER_ASYNC_ESSAY_REVIEW],
      false,
    ],
  ])('%s', async (_name, user, flags, shown) => {
    const { wrapper } = mountDashboard({ user, flags })
    await flushPromises()
    expect(has(wrapper, 'essay-review-card')).toBe(shown)
    expect(NetworkService.getPendingAsyncReviewCount).toHaveBeenCalledTimes(
      shown ? 1 : 0
    )
  })

  it.each([
    [{ count: 1 }, '1 submission awaiting review'],
    [{ count: 3 }, '3 submissions awaiting review'],
  ])('shows the count %j', async (response, title) => {
    vi.mocked(NetworkService.getPendingAsyncReviewCount).mockResolvedValue(
      response
    )
    const { wrapper } = mountDashboard({
      user: eligible,
      flags: [FLAGS.VOLUNTEER_ASYNC_ESSAY_REVIEW],
    })
    await flushPromises()
    expect(has(wrapper, title)).toBe(true)
  })

  it('keeps the default title when the count fails to load', async () => {
    vi.mocked(NetworkService.getPendingAsyncReviewCount).mockRejectedValue(
      networkErrorFromServer(500, { err: 'down' })
    )
    const { wrapper } = mountDashboard({
      user: eligible,
      flags: [FLAGS.VOLUNTEER_ASYNC_ESSAY_REVIEW],
    })
    await flushPromises()
    expect(has(wrapper, 'See submissions awaiting review')).toBe(true)
  })

  it('tracks the card view once even when it hides and shows again', async () => {
    const { wrapper } = mountDashboard({
      user: eligible,
      flags: [FLAGS.VOLUNTEER_ASYNC_ESSAY_REVIEW],
    })
    const flagsStore = useFeatureFlagsStore()
    flagsStore.toggleFlags[
      FLAGS.VOLUNTEER_ASYNC_ESSAY_REVIEW as keyof typeof flagsStore.toggleFlags
    ] = false as never
    await flushPromises()
    flagsStore.toggleFlags[
      FLAGS.VOLUNTEER_ASYNC_ESSAY_REVIEW as keyof typeof flagsStore.toggleFlags
    ] = true as never
    await flushPromises()
    expect(has(wrapper, 'essay-review-card')).toBe(true)
    expect(
      vi
        .mocked(AnalyticsService.captureEvent)
        .mock.calls.filter(
          ([event]) =>
            event === EVENTS.VOLUNTEER_ASYNC_ESSAY_REVIEW_DASHBOARD_CARD_VIEWED
        )
    ).toHaveLength(1)
  })

  it('opens the review list on click', async () => {
    const { wrapper, push } = mountDashboard({
      user: eligible,
      flags: [FLAGS.VOLUNTEER_ASYNC_ESSAY_REVIEW],
    })
    await flushPromises()
    await clickTestId(wrapper, '3 submissions awaiting review')
    expect(push).toHaveBeenCalledWith('/volunteer/essay-reviews')
    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
      EVENTS.VOLUNTEER_ASYNC_ESSAY_REVIEW_DASHBOARD_CTA_CLICKED
    )
  })
})

describe('notifications card', () => {
  it.each([
    ['default', 'Optional'],
    ['denied', 'browser settings'],
    ['granted', 'Completed'],
  ])('permission %s shows the card with its status', (permission, subtitle) => {
    vi.stubGlobal('Notification', { permission })
    const { wrapper } = mountDashboard()
    expect(text(wrapper, 'Enable Browser Notifications-container')).toContain(
      subtitle
    )
  })

  it('hides the card once permission is granted and availability is set', () => {
    vi.stubGlobal('Notification', { permission: 'granted' })
    const { wrapper } = mountDashboard({
      user: { availabilityLastModifiedAt: '2026-01-01' },
    })
    expect(has(wrapper, 'notifications-card')).toBe(false)
  })

  describe('without Notification support', () => {
    const original = Object.getOwnPropertyDescriptor(window, 'Notification')
    beforeEach(() => {
      Reflect.deleteProperty(window, 'Notification')
    })
    afterEach(() => {
      Object.defineProperty(window, 'Notification', original!)
    })

    it('shows the card as not enabled', () => {
      const { wrapper } = mountDashboard()
      expect(text(wrapper, 'Enable Browser Notifications-container')).toContain(
        'browser settings'
      )
    })
  })

  it('enabling browser notifications completes the card once availability is set', async () => {
    vi.stubGlobal('Notification', {
      permission: 'default',
      requestPermission: (cb: (p: string) => void) => cb('granted'),
    })
    const { wrapper } = mountDashboard({
      user: { availabilityLastModifiedAt: '2026-01-01' },
    })
    expect(has(wrapper, 'notifications-card')).toBe(true)
    await clickTestId(wrapper, 'Enable Browser Notifications')
    expect(has(wrapper, 'notifications-card')).toBe(false)
  })

  it('stays hidden once this coach dismissed it', () => {
    localStorage.setItem('DISMISSED_NOTIFICATIONS_CARD', 'coach-1')
    const { wrapper } = mountDashboard()
    expect(has(wrapper, 'notifications-card')).toBe(false)
  })

  it('shows again for a different coach than the one who dismissed it', () => {
    localStorage.setItem('DISMISSED_NOTIFICATIONS_CARD', 'someone-else')
    const { wrapper } = mountDashboard()
    expect(has(wrapper, 'notifications-card')).toBe(true)
  })

  it('dismissing hides the card, remembers the coach and tells the list card', async () => {
    const { wrapper } = mountDashboard()
    await wrapper
      .getComponent('[data-testid="notifications-card"]')
      .findComponent(CrossIcon)
      .trigger('click')
    await flushPromises()
    expect(has(wrapper, 'notifications-card')).toBe(false)
    expect(localStorage.getItem('DISMISSED_NOTIFICATIONS_CARD')).toBe('coach-1')
    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
      EVENTS.SKIP_AVAILABILITY_REQT_CARD_DISMISSED
    )
    expect(
      wrapper
        .get('[data-testid="list-sessions-card"]')
        .attributes('data-dismissed')
    ).toBe('true')
  })

  it('Sign Up for Texts opens the calendar', async () => {
    const { wrapper, push } = mountDashboard()
    await clickTestId(wrapper, 'Sign Up for Texts')
    expect(push).toHaveBeenCalledWith('/calendar')
    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
      EVENTS.SKIP_AVAILABILITY_REQT_CLICKED_SIGN_UP_FOR_TEXT_NOTIFICATIONS
    )
  })
})

describe('milestone modal', () => {
  const HOUR = 'completed-first-hour-of-tutoring'
  const STUDENTS = 'tutored-first-three-students'

  it.each([
    [HOUR, { hoursTutored: 1 }, ['hour']],
    [STUDENTS, { uniqueStudentsHelpedCount: 3 }, ['students']],
    [HOUR, { hoursTutored: 0.5 }, []],
    [HOUR, { uniqueStudentsHelpedCount: 3 }, []],
    [STUDENTS, { uniqueStudentsHelpedCount: 2, hoursTutored: 5 }, []],
    ['control', { hoursTutored: 5, uniqueStudentsHelpedCount: 5 }, []],
  ])('variant %s with %j', (variant, user, type) => {
    const { wrapper } = mountDashboard({ user, variant })
    expect(
      wrapper
        .findAll('[data-testid="milestone-modal"]')
        .map((el) => el.attributes('data-milestone'))
    ).toEqual(type)
  })

  it('stays hidden after a previous share', () => {
    localStorage.setItem('hasSharedMilestone', 'true')
    const { wrapper } = mountDashboard({
      user: { hoursTutored: 1 },
      variant: HOUR,
    })
    expect(has(wrapper, 'milestone-modal')).toBe(false)
  })

  it('closing records the share in storage and the user store', async () => {
    const { wrapper } = mountDashboard({
      user: { hoursTutored: 1 },
      variant: HOUR,
    })
    await wrapper
      .get('[data-testid="milestone-modal"] [data-testid="stub-close"]')
      .trigger('click')
    expect(has(wrapper, 'milestone-modal')).toBe(false)
    expect(localStorage.getItem('hasSharedMilestone')).toBe('true')
    expect(useUserStore().hasSharedMilestone).toBe(true)
  })
})

describe('share info modal', () => {
  const flags = [FLAGS.SHOW_VOLUNTEER_OPT_IN_TO_SHARE_INFO]
  const loaded = { loaded: true }

  it.each([
    [
      'a tutored coach who has not chosen',
      { numSessionsTutored: 1 },
      loaded,
      flags,
      true,
    ],
    [
      'no sessions tutored yet',
      { numSessionsTutored: 0 },
      loaded,
      flags,
      false,
    ],
    [
      'already chose',
      { numSessionsTutored: 1, publicProfileKeys: [] },
      loaded,
      flags,
      false,
    ],
    [
      'dismissed before',
      { numSessionsTutored: 1 },
      { loaded: true, dismissedAt: '2026-01-01' },
      flags,
      false,
    ],
    [
      'flags still loading',
      { numSessionsTutored: 1 },
      { loaded: false },
      flags,
      false,
    ],
    ['feature flag off', { numSessionsTutored: 1 }, loaded, [], false],
  ])('%s', (_name, user, productFlags, enabledFlags, shown) => {
    const { wrapper } = mountDashboard({
      user,
      flags: enabledFlags,
      productFlags,
    })
    expect(has(wrapper, 'share-info-modal')).toBe(shown)
    expect(
      vi
        .mocked(AnalyticsService.captureEvent)
        .mock.calls.filter(
          ([event]) => event === EVENTS.VOLUNTEER_SAW_SHARE_INFO_MODAL
        )
    ).toHaveLength(shown ? 1 : 0)
  })

  it('closing hides it for the rest of the visit', async () => {
    const { wrapper } = mountDashboard({
      user: { numSessionsTutored: 1 },
      flags,
      productFlags: loaded,
    })
    await wrapper
      .get('[data-testid="share-info-modal"] [data-testid="stub-close"]')
      .trigger('click')
    expect(has(wrapper, 'share-info-modal')).toBe(false)
  })
})

describe('online status modal', () => {
  const flags = [FLAGS.VOLUNTEER_SHOW_ONLINE_STATUS_FAKE_DOOR]

  it('is hidden when the flag is off', () => {
    expect(has(mountDashboard().wrapper, 'online-status-modal')).toBe(false)
  })

  it('closing hides it and remembers this coach', async () => {
    const { wrapper } = mountDashboard({ flags })
    expect(has(wrapper, 'online-status-modal')).toBe(true)
    await wrapper
      .get('[data-testid="online-status-modal"] [data-testid="stub-close"]')
      .trigger('click')
    expect(has(wrapper, 'online-status-modal')).toBe(false)
    expect(hasSeenShowOnlineStatusModal('coach-1')).toBe(true)
    expect(has(mountDashboard({ flags }).wrapper, 'online-status-modal')).toBe(
      false
    )
  })
})

describe('on load', () => {
  it('opens the welcome modal on the first dashboard visit and closes it', async () => {
    const { wrapper } = mountDashboard({ firstVisit: true })
    expect(has(wrapper, 'welcome-modal')).toBe(true)
    await wrapper
      .get('[data-testid="welcome-modal"] [data-testid="stub-close"]')
      .trigger('click')
    expect(has(wrapper, 'welcome-modal')).toBe(false)
  })

  it('skips the welcome modal on later visits', () => {
    expect(has(mountDashboard().wrapper, 'welcome-modal')).toBe(false)
  })

  it('reports an SSO sign-up redirect once and clears the marker', () => {
    localStorage.setItem('isSSOSignUpRedirect', 'true')
    mountDashboard()
    expect(AnalyticsService.registerVolunteer).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'coach-1' })
    )
    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
      EVENTS.ACCOUNT_VERIFIED,
      { verificationMethod: 'email' }
    )
    expect(localStorage.getItem('isSSOSignUpRedirect')).toBeNull()
  })

  it('does not report a verification without the redirect marker', () => {
    mountDashboard()
    expect(AnalyticsService.registerVolunteer).not.toHaveBeenCalled()
  })

  it('shows the joined-team modal for the stored team and removes the code', async () => {
    localStorage.setItem('joinedTeamCode', 'TEAM1')
    const { wrapper } = mountDashboard({ groupName: 'Team One' })
    expect(
      wrapper.get('[data-testid="joined-team-modal"]').attributes('data-team')
    ).toBe('Team One')
    expect(localStorage.getItem('joinedTeamCode')).toBeNull()
    await wrapper
      .get('[data-testid="joined-team-modal"] [data-testid="stub-close"]')
      .trigger('click')
    expect(has(wrapper, 'joined-team-modal')).toBe(false)
  })

  it('hides the joined-team modal when the coach has no team', () => {
    localStorage.setItem('joinedTeamCode', 'TEAM1')
    expect(has(mountDashboard().wrapper, 'joined-team-modal')).toBe(false)
  })
})

describe('locked session click', () => {
  const session: Session = {
    subTopic: 'algebraOne',
    subjectDisplayName: 'Algebra 1',
  }
  const subjects = {
    algebraOne: { isComputedUnlock: false, unlockQuizName: 'algebraOneQuiz' },
    calculusAB: { isComputedUnlock: true },
  }
  const ready = {
    ...COMPLETE_BACKGROUND,
    isOnboarded: false,
    hasCompletedVolunteerTraining: true,
    certifications: { algebraOne: { passed: true } },
  }

  function mountLocked(user: Record<string, unknown>) {
    const mounted = mountDashboard({
      user,
      flags: [FLAGS.COMBINED_ONBOARDING_CHECKLIST],
      subjects,
    })

    const click = (s: Session = session) =>
      (
        mounted.wrapper
          .findComponent(STUBS.ListSessionsCard)
          .props('sessionClickOverride') as (s: Session) => void
      )(s)
    return { ...mounted, click }
  }

  it.each([
    [
      'background info missing',
      { ...ready, occupation: [] },
      'complete-background-info',
      'next-task-modal',
    ],
    [
      'training missing',
      { ...ready, hasCompletedVolunteerTraining: false },
      'complete-volunteer-training',
      'next-task-modal',
    ],
    [
      'subject not passed',
      { ...ready, certifications: { algebraOne: { passed: false } } },
      'subject-certification',
      'next-task-modal',
    ],
    [
      'photo ID empty',
      { ...ready, photoIdStatus: 'EMPTY' },
      'upload-photo-EMPTY',
      'photo-upload-modal',
    ],
    [
      'photo ID missing',
      { ...ready },
      'upload-photo-undefined',
      'photo-upload-modal',
    ],
    [
      'photo ID under review',
      { ...ready, photoIdStatus: 'SUBMITTED' },
      'upload-photo-SUBMITTED',
      'photo-upload-modal',
    ],
  ])('%s', async (_name, user, step, modal) => {
    const { wrapper, click } = mountLocked(user)
    click()
    await flushPromises()
    expect(has(wrapper, modal)).toBe(true)
    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
      EVENTS.LOCKED_SESSIONS_CLICKED_UNLOCK_SUBJECT,
      { subject: 'algebraOne', step }
    )
  })

  it('does nothing for a coach with everything done', async () => {
    const { wrapper, click } = mountLocked({
      ...ready,
      photoIdStatus: 'APPROVED',
    })
    click()
    await flushPromises()
    expect(has(wrapper, 'next-task-modal')).toBe(false)
    expect(has(wrapper, 'photo-upload-modal')).toBe(false)
    expect(AnalyticsService.captureEvent).not.toHaveBeenCalledWith(
      EVENTS.LOCKED_SESSIONS_CLICKED_UNLOCK_SUBJECT,
      expect.anything()
    )
  })

  it.each([
    [
      'background info',
      { ...ready, occupation: [] },
      session,
      '/background-information',
    ],
    [
      'training',
      { ...ready, hasCompletedVolunteerTraining: false },
      session,
      '/training/course/upchieve101',
    ],
    [
      'a quiz subject',
      { ...ready, certifications: { algebraOne: { passed: false } } },
      session,
      '/training/algebra-one-quiz/quiz',
    ],
    [
      'a computed-unlock subject',
      { ...ready, certifications: { calculusAB: { passed: false } } },
      { subTopic: 'calculusAB', subjectDisplayName: 'Calculus AB' },
      '/training?openTo=calculusAB',
    ],
  ])(
    'the next-task action for %s navigates',
    async (_name, user, locked, route) => {
      const { wrapper, click, push } = mountLocked(user)
      click(locked)
      await flushPromises()
      await wrapper
        .get('[data-testid="next-task-modal"] [data-testid="stub-action"]')
        .trigger('click')
      expect(push).toHaveBeenCalledWith(route)
    }
  )

  it('closing the next-task modal hides it', async () => {
    const { wrapper, click } = mountLocked({ ...ready, occupation: [] })
    click()
    await flushPromises()
    await wrapper
      .get('[data-testid="next-task-modal"] [data-testid="stub-close"]')
      .trigger('click')
    expect(has(wrapper, 'next-task-modal')).toBe(false)
  })
})
