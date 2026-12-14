import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import {
  createRouter,
  createMemoryHistory,
  RouterView,
  type Router,
} from 'vue-router'
import type {
  NewUserResponse,
  StudentPartnerOrgManuallyApprovedResponse,
} from '@upchieve/api-contracts/auth'
import vuetify from '@/plugins/vuetify'
import NetworkService from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import {
  networkErrorFromServer,
  networkFailure,
} from '../../helpers/network-error'
import StudentPartnerSignupView from '@/views/SignupView/StudentPartnerSignupView.vue'

describe('StudentPartnerSignupView', () => {
  let DEFAULT_STUDENT_PARTNER: StudentPartnerOrgManuallyApprovedResponse['studentPartner']
  let router: Router

  const getWrapper = async () => {
    vi.spyOn(NetworkService, 'getStudentPartner').mockResolvedValue({
      studentPartner: DEFAULT_STUDENT_PARTNER,
    })
    vi.spyOn(NetworkService, 'getStudentSignupSources').mockResolvedValue({
      signupSources: [],
    })
    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/signup/student/:partnerKey',
          component: StudentPartnerSignupView,
        },
        { path: '/verify', component: { template: '<div />' } },
      ],
    })
    await router.push('/signup/student/test-partner-org')
    const wrapper = mount(RouterView, {
      global: { plugins: [router, vuetify] },
    })
    await flushPromises()
    return wrapper
  }
  beforeEach(() => {
    DEFAULT_STUDENT_PARTNER = {
      collegeSignup: false,
      highSchoolSignup: true,
      key: 'test-partner-org',
      name: 'Test Partner Org',
      schoolSignupRequired: true,
      signupCode: 'TPO1',
      sites: ['Site B', 'Site A', 'Site Z', 'Site G'],
      isSchool: false,
      deactivated: false,
      isManuallyApproved: false,
    }
  })

  it('Should display partner sites in the dropdown in alphabetical order', async () => {
    const wrapper = await getWrapper()
    const siteSelect = wrapper.get('[data-testid="site-select"]')
    expect(siteSelect.attributes()['options']).toEqual(
      'Site A,Site B,Site G,Site Z'
    ) // alphabetized
  })

  const submitForm = async (wrapper: VueWrapper) => {
    await wrapper.get('[data-testid="partner-signup-form"]').trigger('submit')
    await flushPromises()
  }

  it('goes to /verify when registration succeeds', async () => {
    vi.spyOn(NetworkService, 'registerStudent').mockResolvedValue(
      {} as NewUserResponse
    )
    const wrapper = await getWrapper()
    await submitForm(wrapper)

    expect(NetworkService.registerStudent).toHaveBeenCalledOnce()
    expect(router.currentRoute.value.path).toBe('/verify')
  })

  it.each([
    [
      '422 with an error',
      () => networkErrorFromServer(422, { err: 'Email taken' }),
      'Email taken',
      0,
    ],
    [
      '422 without an error',
      () => networkErrorFromServer(422, {}),
      'Failed: Please try again.',
      0,
    ],
    [
      '500',
      () => networkErrorFromServer(500, {}),
      'Failed: Please try again.',
      1,
    ],
    ['network failure', () => networkFailure(), 'Failed: Please try again.', 1],
  ])(
    'shows the error when registration is rejected: %s',
    async (_label, rejection, shown, logged) => {
      vi.spyOn(LoggerService, 'noticeError').mockReturnValue(undefined)
      vi.spyOn(NetworkService, 'registerStudent').mockRejectedValue(rejection())
      const wrapper = await getWrapper()
      await submitForm(wrapper)

      expect(wrapper.get('[data-testid="form-errors"]').text()).toContain(shown)
      expect(LoggerService.noticeError).toHaveBeenCalledTimes(logged)
    }
  )
})
