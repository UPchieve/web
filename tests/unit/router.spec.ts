import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import axios from 'axios'
import router from '@/router'
import { useNthsStore } from '@/stores/nths'
import NetworkService, { axiosInstance } from '@/services/NetworkService'
import { useUserStore } from '@/stores/user'
import FeatureFlagService from '@/services/FeatureFlagService'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'
import { nthsGroup } from './fixtures/nths'

const subjects = {
  apChemistry: {
    name: 'apChemistry',
    displayName: 'AP Chemistry',
    unlockQuizName: 'chemistry',
  },
  chemistry: {
    name: 'chemistry',
    displayName: 'Chemistry',
    unlockQuizName: null,
  },
  prealgebra: {
    name: 'prealgebra',
    displayName: 'Prealgebra',
    unlockQuizName: null,
  },
}
const volunteer = {
  id: 'test-vol',
  verified: true,
  userType: 'volunteer',
  certifications: {},
}

const visit = async (path: string) => {
  await router.push(path)
  await flushPromises()
  return router.currentRoute.value.path
}

const nthsGroupWithRole = (roleName: 'admin' | 'member') => [
  nthsGroup({ groupInfo: { id: 'nths-group-1' }, memberInfo: { roleName } }),
]

const RESET_PATH = '/reset-for-testing'
router.addRoute({ path: RESET_PATH, component: { render: () => null } })
beforeEach(async () => {
  NetworkService.authStatus = vi.fn().mockResolvedValue({ authenticated: true })
  NetworkService.user = vi.fn().mockResolvedValue({ user: volunteer })
  // To prevent dependencies in order of test, start each test with the router
  // hitting a "reset path"
  await router.replace(RESET_PATH)
})

describe('NTHS signup handoff', () => {
  it.each(['/welcome', '/dashboard'])(
    'opens the joined screen before %s for a newly signed-up volunteer',
    async (destination) => {
      localStorage.setItem(
        'nthsSignupHandoff',
        JSON.stringify({ inviteCode: 'TEAM123', userId: volunteer.id })
      )
      useUserStore().user = { ...volunteer }
      await visit(destination)
      expect(router.currentRoute.value.fullPath).toBe(
        '/join-team/TEAM123?joined=1'
      )
      expect(localStorage.getItem('nthsSignupHandoff')).toBeNull()
    }
  )
  it('ignores an abandoned signup handoff for a different account', async () => {
    localStorage.setItem(
      'nthsSignupHandoff',
      JSON.stringify({ inviteCode: 'TEAM123', userId: 'another-user' })
    )
    useUserStore().user = { ...volunteer }
    await visit('/dashboard')
    expect(router.currentRoute.value.path).not.toBe('/join-team/TEAM123')
    expect(localStorage.getItem('nthsSignupHandoff')).toBeNull()
  })
})

describe('quiz route alias redirect', () => {
  beforeEach(() => {
    NetworkService.getSubjects = vi.fn().mockResolvedValue({ subjects })
    NetworkService.getQuestions = vi
      .fn()
      .mockResolvedValue({ questions: [{ _id: 'q1' }] })
  })

  it('reroutes a locked alias to the quiz it reuses', async () => {
    expect(await visit('/training/ap-chemistry/quiz')).toBe(
      '/training/chemistry/quiz'
    )
  })

  it('leaves a non-alias subject alone', async () => {
    expect(await visit('/training/prealgebra/quiz')).toBe(
      '/training/prealgebra/quiz'
    )
  })

  it('does not reroute the reused quiz itself (no redirect loop)', async () => {
    expect(await visit('/training/chemistry/quiz')).toBe(
      '/training/chemistry/quiz'
    )
  })
})

describe('response interceptor', () => {
  it('rejects with the original error when the request was canceled', async () => {
    const controller = new AbortController()
    const request = axiosInstance.get('/api/user', {
      signal: controller.signal,
    })
    // An already-aborted signal rejects on the synchronous request path, before the
    // response interceptors run, so the abort has to land after the request is sent.
    controller.abort()

    await expect(request).rejects.toMatchObject({
      isAxiosError: true,
      code: 'ERR_CANCELED',
    })
  })

  it('rejects with the original error when no response arrives', async () => {
    // Chromium refuses port 1 outright (WHATWG bad-port list), so this fails without
    // depending on what is listening.
    const request = axiosInstance.get('http://127.0.0.1:1/api/user')

    await expect(request).rejects.toMatchObject({
      isAxiosError: true,
      code: 'ERR_NETWORK',
    })
  })

  it('rejects with the original error when the failure precedes the request', async () => {
    const thrown = new axios.AxiosError(
      'request interceptor failed',
      'ERR_TEST'
    )
    const interceptor = axiosInstance.interceptors.request.use(() => {
      throw thrown
    })

    try {
      await expect(axiosInstance.get('/api/user')).rejects.toBe(thrown)
    } finally {
      axiosInstance.interceptors.request.eject(interceptor)
    }
  })

  it('rejects with the original error when a response is present', async () => {
    // The test server answers every path with the SPA shell, so rejecting every status
    // is the only way to drive a response-bearing error through the handler body.
    const request = axiosInstance.get('/api/user', {
      validateStatus: () => false,
    })

    await expect(request).rejects.toMatchObject({
      isAxiosError: true,
      response: { status: 200 },
    })
  })
})

describe('nthsAdminOnly route guard', () => {
  it.each(['/groups/to-do', '/groups/manage'])(
    'sends a plain member from %s to home and lets an admin stay',
    async (path) => {
      useNthsStore().setNTHSGroups(nthsGroupWithRole('member'))
      expect(await visit(path)).toBe('/groups/home')

      useNthsStore().setNTHSGroups(nthsGroupWithRole('admin'))
      expect(await visit(path)).toBe(path)
    }
  )
})

describe('blocked student-volunteer route guard', () => {
  it('redirects blocked users away from volunteer routes', async () => {
    NetworkService.user = vi.fn().mockResolvedValue({
      user: {
        ...volunteer,
        isOnboarded: true,
        roleContext: { roles: ['student', 'volunteer'] },
      },
    })
    useFeatureFlagsStore().toggleFlags[
      POSTHOG_FEATURE_FLAGS.BLOCK_STUDENT_COACH_MODE
    ] = true

    expect(await visit('/training')).toBe('/dashboard')
  })
})

describe('volunteer hours flag guard', () => {
  beforeEach(() => {
    // An onboarded volunteer, so /dashboard doesn't send them on to /welcome
    NetworkService.user = vi
      .fn()
      .mockResolvedValue({ user: { ...volunteer, isOnboarded: true } })
  })

  const showPage = (enabled: boolean | undefined) => {
    vi.spyOn(
      FeatureFlagService as { isFeatureEnabled: (flag: string) => unknown },
      'isFeatureEnabled'
    ).mockImplementation((flag) =>
      flag === POSTHOG_FEATURE_FLAGS.SHOW_STUDENT_TO_VOLUNTEER_HOURS_PAGE
        ? enabled
        : undefined
    )
    useFeatureFlagsStore().updateFlags()
  }

  afterEach(() => showPage(undefined))

  // posthog-js drops a falsy bootstrap flag, so an excluded user's flag
  // arrives as undefined and the store default decides
  it.each(['/volunteer-hours', '/hour-calculator'])(
    'redirects to the dashboard from %s when the flag is unset',
    async (path) => {
      showPage(undefined)

      expect(await visit(path)).toBe('/dashboard')
    }
  )

  it('reaches the page when the flag is on', async () => {
    showPage(true)

    expect(await visit('/volunteer-hours')).toBe('/volunteer-hours')
  })
})

describe('legacy NTHS tab redirects', () => {
  beforeEach(() => {
    // Any NTHS group satisfies the parent /groups route guard
    // (nthsRouteGuard('group')) so these redirects can land at all; an admin
    // also passes the Manage tab's own guard.
    useNthsStore().setNTHSGroups(nthsGroupWithRole('admin'))
  })

  it.each([
    { from: '/groups/dashboard', to: '/groups/home' },
    { from: '/groups/apply-preview', to: '/groups/home' },
    { from: '/groups/members', to: '/groups/manage' },
    { from: '/groups/setup', to: '/groups/manage' },
    { from: '/groups/manage-team', to: '/groups/manage' },
    { from: '/groups/settings', to: '/groups/manage' },
  ])('sends $from to $to', async ({ from, to }) => {
    expect(await visit(from)).toBe(to)
  })
})

describe('NTHS load failure page', () => {
  beforeEach(() => {
    useNthsStore().setNTHSGroups([])
    vi.spyOn(useNthsStore(), 'fetchNthsData').mockRejectedValue(
      new Error('boom')
    )
  })

  it('keeps the coach on the page they asked for when the load fails', async () => {
    await visit('/dashboard')
    await visit('/groups/home')
    expect(router.currentRoute.value.name).toBe('NTHSLoadFailed')
    expect(router.currentRoute.value.fullPath).toBe('/groups/home')
  })

  it('keeps a coach in student mode on the page they asked for when the switch to coach fails', async () => {
    const studentMode = {
      ...volunteer,
      userType: 'student',
      roleContext: { roles: ['student', 'volunteer'] },
    }
    NetworkService.user = vi.fn().mockResolvedValue({ user: studentMode })
    NetworkService.switchActiveRole = vi
      .fn()
      .mockRejectedValue(new Error('boom'))
    useUserStore().user = { ...studentMode }

    await visit('/groups/home')

    expect(router.currentRoute.value.name).toBe('NTHSLoadFailed')
    expect(router.currentRoute.value.fullPath).toBe('/groups/home')
  })

  it('redirects a typed unknown /groups URL instead of showing the failure page', async () => {
    useNthsStore().setNTHSGroups(nthsGroupWithRole('admin'))
    await visit('/dashboard')
    const notFoundPath = await visit('/no-such-page')
    await visit('/dashboard')
    expect(await visit('/groups/foo')).toBe(notFoundPath)
  })
})

describe('Welcome page', () => {
  it('Redirects a non-volunteer to the dashboard', async () => {
    NetworkService.user = vi.fn().mockResolvedValue({
      user: {
        userType: 'student',
        id: '123',
        verified: true,
      },
    })
    expect(await visit('/welcome')).toEqual('/dashboard')
  })

  it('Redirects a volunteer with a subject certification to the dashboard', async () => {
    NetworkService.user = vi.fn().mockResolvedValue({
      user: {
        userType: 'volunteer',
        id: '123',
        verified: true,
        certifications: {
          prealgebra: {
            passed: true,
          },
        },
      },
    })
    expect(await visit('/welcome')).toEqual('/dashboard')
  })

  it('Goes to the welcome page if the volunteer has no subject certifications', async () => {
    NetworkService.user = vi.fn().mockResolvedValue({
      user: {
        userType: 'volunteer',
        id: '123',
        verified: true,
        certifications: {},
      },
    })
    expect(await visit('/welcome')).toEqual('/welcome')
  })
})
