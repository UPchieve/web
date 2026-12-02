import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory, RouterView } from 'vue-router'
import vuetify from '@/plugins/vuetify'
import NetworkService from '@/services/NetworkService'
import StudentPartnerSignupView from '@/views/SignupView/StudentPartnerSignupView.vue'

describe('StudentPartnerSignupView', () => {
  var DEFAULT_STUDENT_PARTNER = {}

  const getWrapper = async () => {
    vi.spyOn(NetworkService, 'getStudentPartner').mockResolvedValue({
      data: { studentPartner: DEFAULT_STUDENT_PARTNER },
    })
    vi.spyOn(NetworkService, 'getStudentSignupSources').mockResolvedValue({
      data: { signupSources: [] },
    })
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/signup/student/:partnerKey',
          component: StudentPartnerSignupView,
        },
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
    }
  })

  it('Should display partner sites in the dropdown in alphabetical order', async () => {
    const wrapper = await getWrapper()
    const siteSelect = wrapper.get('[data-testid="site-select"]')
    expect(siteSelect.attributes()['options']).toEqual(
      'Site A,Site B,Site G,Site Z'
    ) // alphabetized
  })
})
