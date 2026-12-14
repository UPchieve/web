import { mount, flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi } from 'vitest'
import type { UserForAdminDetailWithRoleContextPublic } from '@upchieve/api-contracts/users'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import AdminEditUser from '@/views/Admin/AdminEditUser.vue'
import NetworkService from '@/services/NetworkService'

function optionText(option: string | number | Record<string, unknown>) {
  if (typeof option === 'object') return option.text
  return option
}

describe('AdminEditUser.vue', () => {
  const DEFAULT_USER: UserForAdminDetailWithRoleContextPublic = {
    id: 'user-id',
    createdAt: '2024-01-01T00:00:00.000Z',
    isDeleted: false,
    isTestUser: false,
    verified: false,
    numPastSessions: 0,
    references: [],
    background: {},
    roleContext: {
      activeRole: 'student',
      legacyRole: 'student',
      roles: ['student'],
    },
    userType: 'student',
    roles: ['student'],
    firstName: 'Student',
    lastName: 'Test',
    email: 'student@test.com',
    partnerSite: '',
    isDeactivated: false,
    isApproved: false,
    studentPartnerOrg: 'studentPartnerOrg',
    volunteerPartnerOrg: 'volunteerPartnerOrg',
  }

  const getWrapper = (
    overrides: { user?: Partial<UserForAdminDetailWithRoleContextPublic> } = {}
  ) => {
    const localUser = { ...DEFAULT_USER, ...(overrides.user ?? {}) }

    return mount(AdminEditUser, {
      props: {
        user: localUser,
        toggleEditMode: vi.fn(),
        getUser: vi.fn(),
      },
    })
  }

  it('should show TRUE OR FALSE options for banned for volunteers', async () => {
    NetworkService.adminGetVolunteerPartners = vi
      .fn()
      .mockResolvedValueOnce({ partnerOrgs: [] })
    const wrapper = getWrapper({
      user: { userType: 'volunteer', roles: ['volunteer'] },
    })

    await flushPromises()

    const options = wrapper
      .findComponent<
        typeof FormSelect
      >('[data-testid="admin-edit-user-banned"]')
      .props().options

    const optionTexts = (options ?? []).map(optionText)

    expect(optionTexts).toContain('None')
    expect(optionTexts).toContain('Complete Ban')
    expect(optionTexts).toContain('Live Media Ban')
    expect(optionTexts).not.toContain('Shadow Ban')
  })

  it('should show NONE, COMPLETE OR SHADOW options for banned for students', async () => {
    NetworkService.adminGetStudentPartners = vi
      .fn()
      .mockResolvedValueOnce({ partnerOrgs: [] })
    NetworkService.adminGetActivePartnersForStudent = vi
      .fn()
      .mockResolvedValueOnce({ activePartners: [] })
    const wrapper = getWrapper({ user: { userType: 'student' } })

    await flushPromises()

    const options = wrapper
      .findComponent<
        typeof FormSelect
      >('[data-testid="admin-edit-user-banned"]')
      .props().options

    const optionTexts = (options ?? []).map(optionText)

    expect(optionTexts).toContain('None')
    expect(optionTexts).toContain('Complete Ban')
    expect(optionTexts).toContain('Shadow Ban')
    expect(optionTexts).toContain('Live Media Ban')
  })
})
