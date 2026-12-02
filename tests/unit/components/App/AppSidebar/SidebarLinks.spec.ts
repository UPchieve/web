import { config, shallowMount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref, type Component, type Ref } from 'vue'
import { vi, type MockInstance } from 'vitest'
import { createStore } from 'vuex'
import { storeOptions } from '@/store'
import { useAppSidebarStore } from '@/stores/app/sidebar'
import { useNthsStore } from '@/stores/nths'
import SidebarLink from '@/components/App/AppSidebar/SidebarLink.vue'
import SidebarLinks from '@/components/App/AppSidebar/SidebarLinks.vue'
import ActivityDot from '@/components/ActivityDot.vue'
import AnalyticsService from '@/services/AnalyticsService'
import NetworkService from '@/services/NetworkService'
import { EVENTS } from '@/consts'

// General links
const CONTACT_LINK = { to: '/contact', text: 'Contact us' }
const DASHBOARD_LINK = { to: '/dashboard', text: 'Dashboard' }

// Student links
const SESSION_HISTORY_LINK = {
  to: '/sessions/history',
  text: 'Session History',
}
const MY_COACHES_LINK = {
  to: '/my-coaches',
  text: 'My Coaches',
}
const MY_CLASSES_LINK = {
  to: '/classes',
  text: 'My Classes',
}
const MY_JOURNEYS_LINK = {
  to: '/journeys',
  text: 'My Journeys',
}
const MY_CLASSES_LINK_TEACHERS = {
  to: '/dashboard',
  text: 'My Classes',
}

const PROGRESS_REPORTS = {
  text: 'My Progress',
  onClick: () => {},
}

// Volunteer links
const MESSAGES_LINK = {
  to: '/messages',
  text: 'Messages',
}
const CALENDAR_LINK = { to: '/calendar', text: 'Schedule' }
const TRAINING_LINK = {
  to: '/training',
  text: 'Training',
}
const LEVEL_UP_IMPACT_LINK = {
  onClick: () => {},
  text: 'Level Up Impact',
}
const COMMUNITY_LINK = {
  // This link changes. Just match the consistent portion.
  to: 'https://join.slack.com/t/upchieveaccommunity/shared_invite/',
  text: 'Community',
}
// Admin links
const ADMIN_LINK = { to: '/admin', text: 'Admin' }
const NTHS_APPLY_LINK = { to: '/groups/apply', text: 'Apply to NTHS' }
const NTHS_CREATE_TEAM_LINK = { to: '/groups/create', text: 'NTHS' }
const NTHS_TEAM_LINK = { to: '/groups', text: 'NTHS' }
const NTHS_PENDING_LINK = {
  to: '/groups/application-pending',
  text: 'Join NTHS',
}

// Links organized by route & user type. Array indices of the links are important.
const links = {
  default: {
    loggedOut: [],
    student: [
      DASHBOARD_LINK,
      PROGRESS_REPORTS,
      MY_CLASSES_LINK,
      MY_JOURNEYS_LINK,
      MY_COACHES_LINK,
      SESSION_HISTORY_LINK,
      CONTACT_LINK,
    ],
    volunteer: [
      DASHBOARD_LINK,
      TRAINING_LINK,
      CALENDAR_LINK,
      LEVEL_UP_IMPACT_LINK,
      SESSION_HISTORY_LINK,
      CONTACT_LINK,
      COMMUNITY_LINK,
    ],
    admin: [
      DASHBOARD_LINK,
      TRAINING_LINK,
      CALENDAR_LINK,
      LEVEL_UP_IMPACT_LINK,
      ADMIN_LINK,
      SESSION_HISTORY_LINK,
      CONTACT_LINK,
      COMMUNITY_LINK,
    ],
    teacher: [MY_CLASSES_LINK_TEACHERS, CONTACT_LINK],
  },
  onboarding: {
    student: [],
    volunteer: [],
  },
}

type WrapperOptions = {
  path?: string
  props?: Record<string, unknown>
  stubs?: Record<string, Component>
  user?: {
    getters?: Record<string, () => unknown>
    state?: Record<string, unknown>
  }
  featureFlags?: { getters?: Record<string, () => unknown> }
  nths?: { state?: Record<string, unknown> }
}

const getWrapper = (options: WrapperOptions = {}) => {
  const DEFAULTS = {
    path: '/',
    props: {
      authenticated: false,
      numberOfStudentClasses: 0,
    },
    user: {
      getters: {
        isStudent: () => true,
        isTeacher: () => false,
        isAdmin: () => false,
        isVolunteer: () => false,
        hasVolunteerRole: () => false,
        hasCertification: () => false,
        isAutoFlowUser: () => false,
      },
      state: {
        userType: 'student',
        isOnboarded: false,
      },
    },
    nths: {
      state: {
        NTHSGroups: [],
      },
    },
  }

  const store = createStore({
    modules: {
      ...storeOptions.modules,
      user: {
        ...storeOptions.modules.user,
        state: {
          ...storeOptions.modules.user.state,
          ...DEFAULTS.user.state,
          ...(options.user?.state ?? {}),
        },
        getters: {
          ...storeOptions.modules.user.getters,
          ...DEFAULTS.user.getters,
          ...(options.user?.getters ?? {}),
        },
      },
      featureFlags: {
        ...storeOptions.modules.featureFlags,
        getters: {
          ...(options.featureFlags?.getters ?? {}),
        },
      },
    },
  })
  const nths = useNthsStore()
  Object.assign(nths, {
    ...DEFAULTS.nths.state,
    ...(options.nths?.state ?? {}),
  })

  return shallowMount(SidebarLinks, {
    global: {
      plugins: [store],
      stubs: options.stubs,
      mocks: { $route: { path: options.path ?? DEFAULTS.path, query: {} } },
    },
    props: {
      ...DEFAULTS.props,
      ...(options.props ?? {}),
    },
  })
}

describe('SidebarLinks', () => {
  it('layout', async () => {
    const wrapper = getWrapper({ props: { authenticated: true } })
    expect(wrapper.classes('SidebarLinks')).toBe(true)
    expect(wrapper.findAllComponents(SidebarLink).length).toBeGreaterThan(0)

    const about = wrapper.find('.SidebarLinks-about')
    expect(about.exists()).toBe(true)
    expect(about.text()).toBe('About UPchieve')
  })

  describe('link tests', () => {
    const testLinks = (
      wrapper: VueWrapper,
      expectedLinks: { to?: string; text: string; onClick?: unknown }[]
    ) => {
      const sidebarLinks = wrapper.findAllComponents(SidebarLink)

      expect(sidebarLinks.length).toBe(expectedLinks.length)
      expectedLinks.forEach((link, i) => {
        const sidebarLink = sidebarLinks[i]
        if (!link.onClick) {
          expect(sidebarLink.props('to')).toContain(link.to)
        }

        // expect(sidebarLink.contains(link.icon)).toBe(true);
        expect(sidebarLink.props('text')).toBe(link.text)
      })
    }

    it('renders default links when not logged in', () => {
      const wrapper = getWrapper()
      testLinks(wrapper, links.default.loggedOut)
    })

    it('renders default links for student', () => {
      const wrapper = getWrapper({ props: { authenticated: true } })
      testLinks(wrapper, links.default.student)
    })

    it('renders onboarding links for student', () => {
      const wrapper = getWrapper({ path: '/onboarding' })
      testLinks(wrapper, links.onboarding.student)
    })

    it('renders default links for volunteer', () => {
      const wrapper = getWrapper({
        props: { authenticated: true },
        user: {
          getters: {
            isVolunteer: () => true,
            hasVolunteerRole: () => true,
            isStudent: () => false,
            hasCertification: () => true,
          },
          state: {
            isOnboarded: true,
          },
        },
      })
      testLinks(wrapper, links.default.volunteer)
    })

    it.each([true, false])(
      'renders the Messages link for a volunteer only when the turn-messages-on-for-coaches flag is on (%s)',
      (isMessagesForCoachesEnabled) => {
        const wrapper = getWrapper({
          props: { authenticated: true },
          user: {
            getters: {
              isVolunteer: () => true,
              hasVolunteerRole: () => true,
              isStudent: () => false,
              hasCertification: () => true,
            },
            state: {
              isOnboarded: true,
            },
          },
          featureFlags: {
            getters: {
              isMessagesForCoachesEnabled: () => isMessagesForCoachesEnabled,
            },
          },
        })
        const messagesLink = wrapper
          .findAllComponents(SidebarLink)
          .find((link) => link.props('text') === MESSAGES_LINK.text)
        expect(messagesLink?.props('to')).toBe(
          isMessagesForCoachesEnabled ? MESSAGES_LINK.to : undefined
        )
      }
    )

    it('does not render any links for an autoflow volunteer', () => {
      const wrapper = getWrapper({
        props: { authenticated: true },
        user: {
          getters: {
            isVolunteer: () => true,
            hasVolunteerRole: () => true,
            isStudent: () => false,
            hasCertification: () => false,
            isAutoFlowUser: () => true,
          },
          state: {
            isOnboarded: true,
            roleContext: {
              roles: ['volunteer'],
            },
          },
        },
      })
      testLinks(wrapper, [])
    })
    it('does render links for an student that has a volunteer role (not eligible for autoflow)', () => {
      const wrapper = getWrapper({
        props: { authenticated: true },
        user: {
          state: {
            isOnboarded: false,
            roleContext: {
              roles: ['volunteer', 'student'],
            },
          },
          getters: {
            hasCertification: () => false,
            isVolunteer: () => true,
            hasVolunteerRole: () => true,
            isStudent: () => false,
          },
        },
      })
      testLinks(wrapper, links.default.volunteer)
    })

    it('renders onboarding links for volunteer', () => {
      const wrapper = getWrapper({
        user: {
          getters: {
            isVolunteer: () => true,
            hasVolunteerRole: () => true,
            isStudent: () => false,
          },
        },
        path: '/onboarding',
      })
      testLinks(wrapper, links.onboarding.volunteer)
    })

    it('renders default links for admin', () => {
      const wrapper = getWrapper({
        user: {
          getters: {
            isAdmin: () => true,
            isVolunteer: () => true,
            hasVolunteerRole: () => true,
            isStudent: () => false,
            hasCertification: () => true,
          },
          state: {
            isOnboarded: true,
          },
        },
        props: { authenticated: true },
      })
      testLinks(wrapper, links.default.admin)
    })

    it('renders default links for teacher', () => {
      const wrapper = getWrapper({
        props: { authenticated: true },
        user: {
          getters: {
            isStudent: () => false,
            isTeacher: () => true,
          },
        },
      })
      testLinks(wrapper, links.default.teacher)
    })

    describe('NTHS', () => {
      it('Renders the "Apply Now" link if the user is not an approved president and not in any groups', async () => {
        const wrapper = getWrapper({
          props: {
            authenticated: true,
          },
          user: {
            getters: {
              isStudent: () => false,
              isVolunteer: () => true,
              hasVolunteerRole: () => true,
              isTeacher: () => false,
            },
          },
          featureFlags: {
            getters: {
              userIsApprovedNTHSPresident: () => false,
              isNTHSApplicationPageEnabled: () => true,
            },
          },
          nths: {
            state: {
              NTHSGroups: [],
              canApplyForNTHSPresident: true,
            },
          },
        })
        const sidebarLinks = wrapper.findAllComponents(SidebarLink)
        expect(sidebarLinks.length).toBeGreaterThanOrEqual(
          links.default.volunteer.length
        )
        const isTargetLinkPresent = sidebarLinks.some((link) => {
          return (
            link.props('to') === NTHS_APPLY_LINK.to &&
            link.props('text') === NTHS_APPLY_LINK.text
          )
        })
        expect(isTargetLinkPresent).toEqual(true)
      })

      it.each(['student', 'volunteer'])(
        'Renders the apply link for a dual-role user in %s mode, and a click reports that mode',
        async (userType) => {
          const captureEvent = vi.spyOn(AnalyticsService, 'captureEvent')
          const wrapper = getWrapper({
            props: { authenticated: true },
            user: {
              getters: {
                isStudent: () => userType === 'student',
                isVolunteer: () => userType === 'volunteer',
                hasVolunteerRole: () => true,
                userType: () => userType,
              },
            },
            featureFlags: {
              getters: { isNTHSApplicationPageEnabled: () => true },
            },
            nths: {
              state: { NTHSGroups: [], canApplyForNTHSPresident: true },
            },
          })
          const link = wrapper.findComponent<typeof SidebarLink>(
            '#nths-group-sidebar-link'
          )
          expect(link.props('to')).toEqual(NTHS_APPLY_LINK.to)

          await link.trigger('click')
          expect(captureEvent).toHaveBeenCalledWith(
            EVENTS.NTHS_SIDEBAR_LINK_CLICKED,
            { destination: 'apply', userType }
          )
        }
      )

      describe('apply link shown event', () => {
        const DESKTOP_WIDTH = 1024
        const PHONE_WIDTH = 375

        const mountCoach = (
          nthsState: Record<string, unknown>,
          windowWidth: number
        ) => {
          storeOptions.modules.app.state.windowWidth = windowWidth
          storeOptions.modules.app.state.isMobileMode =
            windowWidth === PHONE_WIDTH
          return getWrapper({
            props: { authenticated: true },
            user: {
              getters: {
                isStudent: () => false,
                isVolunteer: () => true,
                hasVolunteerRole: () => true,
                isTeacher: () => false,
                userType: () => 'volunteer',
              },
            },
            featureFlags: {
              getters: { isNTHSApplicationPageEnabled: () => true },
            },
            nths: { state: { NTHSGroups: [], ...nthsState } },
          })
        }

        afterEach(() => {
          storeOptions.modules.app.state.windowWidth = 0
          storeOptions.modules.app.state.isMobileMode = false
        })

        it.each([
          {
            name: 'apply on desktop',
            nthsState: { canApplyForNTHSPresident: true },
            windowWidth: DESKTOP_WIDTH,
            expected: [
              [
                EVENTS.NTHS_SIDEBAR_APPLY_LINK_SHOWN,
                { destination: 'apply', userType: 'volunteer' },
              ],
            ],
          },
          {
            name: 'apply behind the collapsed phone sidebar',
            nthsState: { canApplyForNTHSPresident: true },
            windowWidth: PHONE_WIDTH,
            expected: [],
          },
        ])('$name', ({ nthsState, windowWidth, expected }) => {
          const captureEvent = vi.spyOn(AnalyticsService, 'captureEvent')
          mountCoach(nthsState, windowWidth)
          expect(captureEvent.mock.calls).toEqual(expected)
        })

        it('fires when the phone sidebar opens', async () => {
          const captureEvent = vi.spyOn(AnalyticsService, 'captureEvent')
          mountCoach({ canApplyForNTHSPresident: true }, PHONE_WIDTH)
          useAppSidebarStore().expand()
          await nextTick()
          expect(captureEvent).toHaveBeenCalledWith(
            EVENTS.NTHS_SIDEBAR_APPLY_LINK_SHOWN,
            { destination: 'apply', userType: 'volunteer' }
          )
        })
      })

      it('Renders the "My Team" link, not "Apply Now", when the user is in a group but eligibility is still true', async () => {
        const wrapper = getWrapper({
          props: {
            authenticated: true,
          },
          user: {
            getters: {
              isStudent: () => false,
              isVolunteer: () => true,
              hasVolunteerRole: () => true,
              isTeacher: () => false,
            },
          },
          featureFlags: {
            getters: {
              userIsApprovedNTHSPresident: () => false,
              isNTHSApplicationPageEnabled: () => true,
            },
          },
          nths: {
            state: {
              NTHSGroups: [{ groupId: 123, memberInfo: { roleName: 'admin' } }],
              canApplyForNTHSPresident: true,
            },
          },
        })
        const sidebarLinks = wrapper.findAllComponents(SidebarLink)
        const applyLinkPresent = sidebarLinks.some(
          (link) =>
            link.props('to') === NTHS_APPLY_LINK.to &&
            link.props('text') === NTHS_APPLY_LINK.text
        )
        const teamLinkPresent = sidebarLinks.some(
          (link) =>
            link.props('to') === NTHS_TEAM_LINK.to &&
            link.props('text') === NTHS_TEAM_LINK.text
        )
        expect(applyLinkPresent).toEqual(false)
        expect(teamLinkPresent).toEqual(true)
      })

      it('Renders the "Apply Now" link whenever the server says eligible, whatever the status', async () => {
        const wrapper = getWrapper({
          props: {
            authenticated: true,
          },
          user: {
            getters: {
              isStudent: () => false,
              isVolunteer: () => true,
              hasVolunteerRole: () => true,
              isTeacher: () => false,
            },
          },
          featureFlags: {
            getters: {
              isNTHSApplicationPageEnabled: () => true,
            },
          },
          nths: {
            state: {
              NTHSGroups: [],
              canApplyForNTHSPresident: true,
              NTHSCandidateApplicationStatus: 'denied',
            },
          },
        })
        const sidebarLinks = wrapper.findAllComponents(SidebarLink)
        const applyLinkPresent = sidebarLinks.some(
          (link) =>
            link.props('to') === NTHS_APPLY_LINK.to &&
            link.props('text') === NTHS_APPLY_LINK.text
        )
        expect(applyLinkPresent).toEqual(true)
      })

      it('Renders the "Join NTHS" link while an application is under review', async () => {
        const wrapper = getWrapper({
          props: {
            authenticated: true,
          },
          user: {
            getters: {
              isStudent: () => false,
              isVolunteer: () => true,
              hasVolunteerRole: () => true,
              isTeacher: () => false,
            },
          },
          featureFlags: {
            getters: {
              isNTHSApplicationPageEnabled: () => true,
            },
          },
          nths: {
            state: {
              NTHSGroups: [],
              canApplyForNTHSPresident: false,
              NTHSCandidateApplicationStatus: 'applied',
            },
          },
        })
        const sidebarLinks = wrapper.findAllComponents(SidebarLink)
        const pendingLinkPresent = sidebarLinks.some(
          (link) =>
            link.props('to') === NTHS_PENDING_LINK.to &&
            link.props('text') === NTHS_PENDING_LINK.text
        )
        const applyLinkPresent = sidebarLinks.some(
          (link) => link.props('to') === NTHS_APPLY_LINK.to
        )
        expect(pendingLinkPresent).toEqual(true)
        expect(applyLinkPresent).toEqual(false)
        expect(wrapper.vm.shouldShowNthsChapterCreationDot).toEqual(false)
      })

      it('Renders the "Join NTHS" link while the application page is flagged off', async () => {
        const wrapper = getWrapper({
          props: {
            authenticated: true,
          },
          user: {
            getters: {
              isStudent: () => false,
              isVolunteer: () => true,
              hasVolunteerRole: () => true,
              isTeacher: () => false,
            },
          },
          featureFlags: {
            getters: {
              isNTHSApplicationPageEnabled: () => false,
            },
          },
          nths: {
            state: {
              NTHSGroups: [],
              canApplyForNTHSPresident: false,
              NTHSCandidateApplicationStatus: 'applied',
            },
          },
        })
        const sidebarLinks = wrapper.findAllComponents(SidebarLink)
        const pendingLinkPresent = sidebarLinks.some(
          (link) =>
            link.props('to') === NTHS_PENDING_LINK.to &&
            link.props('text') === NTHS_PENDING_LINK.text
        )
        expect(pendingLinkPresent).toEqual(true)
      })

      // Submitting commits 'applied' locally and only then refreshes
      // eligibility, so canApplyForNTHSPresident still reads true until that
      // lands — and stays true if it fails. The pending link has to win.
      it('Renders only the pending link when the coach has applied but eligibility has not refreshed', async () => {
        const wrapper = getWrapper({
          props: {
            authenticated: true,
          },
          user: {
            getters: {
              isStudent: () => false,
              isVolunteer: () => true,
              hasVolunteerRole: () => true,
              isTeacher: () => false,
            },
          },
          featureFlags: {
            getters: {
              isNTHSApplicationPageEnabled: () => true,
            },
          },
          nths: {
            state: {
              NTHSGroups: [],
              canApplyForNTHSPresident: true,
              NTHSCandidateApplicationStatus: 'applied',
            },
          },
        })
        const nthsLinks = wrapper
          .findAllComponents(SidebarLink)
          .filter((link) => link.props('to')?.startsWith('/groups'))
        expect(nthsLinks).toHaveLength(1)
        expect(nthsLinks[0].props('to')).toEqual(NTHS_PENDING_LINK.to)
      })

      it('Renders the "Create Team" link if the application was approved and the user has no group', async () => {
        const wrapper = getWrapper({
          props: {
            authenticated: true,
          },
          user: {
            getters: {
              isStudent: () => false,
              isVolunteer: () => true,
              hasVolunteerRole: () => true,
              isTeacher: () => false,
            },
          },
          featureFlags: {
            getters: {
              isNTHSApplicationPageEnabled: () => false,
            },
          },
          nths: {
            state: {
              NTHSCandidateApplicationStatus: 'approved',
            },
          },
        })
        const sidebarLinks = wrapper.findAllComponents(SidebarLink)
        expect(sidebarLinks.length).toBeGreaterThanOrEqual(
          links.default.volunteer.length
        )
        const isTargetLinkPresent = sidebarLinks.some((link) => {
          return (
            link.props('to') === NTHS_CREATE_TEAM_LINK.to &&
            link.props('text') === NTHS_CREATE_TEAM_LINK.text
          )
        })
        expect(isTargetLinkPresent).toEqual(true)
        expect(wrapper.vm.shouldShowNthsChapterCreationDot).toEqual(true)
      })

      it.each([
        { prompt: 'confirm-return', shown: true },
        { prompt: 'none', shown: false },
      ])(
        'shows the chapter dot ($shown) for the $prompt renewal prompt',
        ({ prompt, shown }) => {
          const wrapper = getWrapper({
            props: { authenticated: true },
            stubs: {
              SidebarLink: {
                render() {
                  return h('div', (this as any).$slots.default?.())
                },
              },
            },
            featureFlags: {
              getters: { isNTHSApplicationPageEnabled: () => true },
            },
            user: {
              getters: {
                isStudent: () => false,
                isVolunteer: () => true,
                hasVolunteerRole: () => true,
                isTeacher: () => false,
              },
            },
            nths: {
              state: {
                NTHSGroups: [
                  {
                    groupInfo: { id: 'group-1' },
                    memberInfo: { roleName: 'admin' },
                    renewal: { prompt },
                  },
                ],
              },
            },
          })

          expect(wrapper.find('[data-testid="nths-dot"]').exists()).toBe(shown)
        }
      )

      it('does not show the chapter creation dot when the approval has expired', () => {
        const wrapper = getWrapper({
          props: { authenticated: true },
          user: {
            getters: {
              isStudent: () => false,
              isVolunteer: () => true,
              hasVolunteerRole: () => true,
              isTeacher: () => false,
            },
          },
          nths: {
            state: {
              NTHSGroups: [],
              NTHSCandidateApplicationStatus: 'approved',
              approvalExpiresAt: new Date(Date.now() - 60_000).toISOString(),
            },
          },
        })

        expect(wrapper.vm.nthsSidebarDestination).toEqual('expired')
        expect(wrapper.vm.shouldShowNthsChapterCreationDot).toEqual(false)
      })

      it('Hides the "Create Team" link when only the approved-president flag is set', async () => {
        const wrapper = getWrapper({
          props: {
            authenticated: true,
          },
          user: {
            getters: {
              isStudent: () => false,
              isVolunteer: () => true,
              hasVolunteerRole: () => true,
              isTeacher: () => false,
            },
          },
          featureFlags: {
            getters: {
              isNTHSApplicationPageEnabled: () => false,
            },
          },
        })
        const sidebarLinks = wrapper.findAllComponents(SidebarLink)
        // The server requires an approved application, so offering the link on
        // the flag alone would send the user into a 403.
        const isTargetLinkPresent = sidebarLinks.some((link) => {
          return link.props('to') === NTHS_CREATE_TEAM_LINK.to
        })
        expect(isTargetLinkPresent).toEqual(false)
      })

      it.each([true, false])(
        'Renders the "My Team" link if the user is in a group, whether or not (%s) they are an approved president',
        async (isApprovedPresident) => {
          const wrapper = getWrapper({
            props: {
              authenticated: true,
            },
            user: {
              getters: {
                isStudent: () => false,
                isVolunteer: () => true,
                hasVolunteerRole: () => true,
                isTeacher: () => false,
              },
            },
            featureFlags: {
              getters: {
                userIsApprovedNTHSPresident: () => isApprovedPresident,
                isNTHSApplicationPageEnabled: () => false,
              },
            },
            nths: {
              state: {
                NTHSGroups: [
                  { groupId: 123, memberInfo: { roleName: 'admin' } },
                ],
              },
            },
          })
          const sidebarLinks = wrapper.findAllComponents(SidebarLink)
          expect(sidebarLinks.length).toBeGreaterThanOrEqual(
            links.default.volunteer.length
          )
          const isTargetLinkPresent = sidebarLinks.some((link) => {
            return (
              link.props('to') === NTHS_TEAM_LINK.to &&
              link.props('text') === NTHS_TEAM_LINK.text
            )
          })
          expect(isTargetLinkPresent).toEqual(true)
          expect(wrapper.vm.shouldShowNthsChapterCreationDot).toEqual(false)
        }
      )
    })
  })

  describe('unread direct messages', () => {
    let getUnreadDirectMessages: MockInstance<
      typeof NetworkService.getUnreadDirectMessages
    >

    beforeEach(() => {
      getUnreadDirectMessages = vi
        .spyOn(NetworkService, 'getUnreadDirectMessages')
        .mockResolvedValue({ senderIds: [] })
    })

    afterEach(() => {
      vi.restoreAllMocks()
    })

    const getDirectMessagesWrapper = (
      isDirectMessagesEnabled: Ref<boolean>,
      authenticated = true
    ) =>
      getWrapper({
        props: { authenticated },
        featureFlags: {
          getters: {
            isDirectMessagesEnabled: () => isDirectMessagesEnabled.value,
          },
        },
      })

    it('fetches them on mount when the direct messages flag is on', () => {
      getDirectMessagesWrapper(ref(true))

      expect(getUnreadDirectMessages).toHaveBeenCalledTimes(1)
    })

    it('fetches them once the direct messages flag turns on', async () => {
      const isDirectMessagesEnabled = ref(false)
      getDirectMessagesWrapper(isDirectMessagesEnabled)
      expect(getUnreadDirectMessages).not.toHaveBeenCalled()

      isDirectMessagesEnabled.value = true
      await nextTick()

      expect(getUnreadDirectMessages).toHaveBeenCalledTimes(1)
    })

    it('does not fetch them when the user is logged out', () => {
      getDirectMessagesWrapper(ref(true), false)

      expect(getUnreadDirectMessages).not.toHaveBeenCalled()
    })

    describe('dot', () => {
      beforeEach(() => {
        config.global.renderStubDefaultSlot = true
      })

      afterEach(() => {
        config.global.renderStubDefaultSlot = false
      })

      const hasUnreadDot = (
        wrapper: ReturnType<typeof getWrapper>,
        linkId: string
      ) =>
        wrapper
          .findAllComponents(SidebarLink)
          .find((link) => link.attributes('id') === linkId)!
          .findComponent(ActivityDot)
          .exists()

      it.each([true, false])(
        'shows on "My Coaches" for a student only when there are unread messages (%s)',
        (hasUnreadDirectMessages) => {
          const wrapper = getWrapper({
            props: { authenticated: true },
            user: {
              state: { user: { studentAssignments: [] } },
              getters: {
                hasUnreadDirectMessages: () => hasUnreadDirectMessages,
              },
            },
          })

          expect(hasUnreadDot(wrapper, 'my-coaches-sidebar-link')).toBe(
            hasUnreadDirectMessages
          )
        }
      )

      it.each([true, false])(
        'shows on "Messages" for a volunteer only when there are unread messages (%s)',
        (hasUnreadDirectMessages) => {
          const wrapper = getWrapper({
            props: { authenticated: true },
            user: {
              getters: {
                isStudent: () => false,
                isVolunteer: () => true,
                hasUnreadDirectMessages: () => hasUnreadDirectMessages,
              },
            },
            featureFlags: {
              getters: { isMessagesForCoachesEnabled: () => true },
            },
          })

          expect(hasUnreadDot(wrapper, 'messages-sidebar-link')).toBe(
            hasUnreadDirectMessages
          )
        }
      )
    })
  })
})
