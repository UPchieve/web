import ProfileView from '@/views/ProfileView/index.vue'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { useUserStore } from '@/stores/user'
import { useSubjectsStore } from '@/stores/subjects'
import UserService from '@/services/UserService'
import AuthService from '@/services/AuthService'
import AnalyticsService from '@/services/AnalyticsService'
import NetworkService from '@/services/NetworkService'
import { beforeEach, describe, expect, it, test, vi } from 'vitest'
import {
  networkErrorFromServer,
  networkFailure,
} from '../../helpers/network-error'
import { nextTick } from 'vue'
import type { IonToast } from '@ionic/vue'
import vuetify from '@/plugins/vuetify'
import { VolunteerOccupations } from '@/services/VolunteerService'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'

const realSetProfile = UserService.setProfile

describe('ProfileView', () => {
  let DEFAULT_USER: Record<string, unknown>

  beforeEach(() => {
    vi.resetAllMocks()
    UserService.setProfile = vi.fn().mockResolvedValue(undefined)
    AuthService.initiateVerification = vi.fn().mockResolvedValue(undefined)
    AnalyticsService.captureEvent = vi.fn().mockReturnValue(undefined)
    NetworkService.addBackgroundInfo = vi.fn().mockResolvedValue(undefined)
    vi.spyOn(useUserStore(), 'addToUser').mockImplementation(() => {})

    DEFAULT_USER = {
      email: 'test@gmail.com',
      phone: '+18187774439',
      phoneVerified: false,
      deactivated: false,
      smsConsent: false,
      userType: 'student',
      subjects: [],
      activeSubjects: [],
      mutedSubjectAlerts: [],
    }
  })

  const getWrapper = (
    overrides: {
      subjects?: ReturnType<typeof useSubjectsStore>['subjects']
      user?: { state?: Record<string, unknown> }
    } = {}
  ) => {
    useSubjectsStore().subjects = { ...(overrides.subjects ?? {}) }
    const user = { ...DEFAULT_USER, ...(overrides.user?.state ?? {}) }
    useUserStore().setUser(user)
    return mount(ProfileView, {
      global: {
        plugins: [vuetify],
      },
    })
  }

  const getPhoneInputs = (wrapper: VueWrapper) => {
    const mazInputs = wrapper.findAll('.m-input-wrapper-input')
    const countryCodeInput = mazInputs
      .find((input) => input.text() === 'Country code')!
      .find('.m-input-input')
    const phoneNumberInput = mazInputs
      .find(
        (input) =>
          input.text() === 'Phone number' ||
          input.text() === 'Example: (201) 555-0123'
      )!
      .find('.m-input-input')
    return { countryCodeInput, phoneNumberInput }
  }

  describe('Render differences between students and volunteers', () => {
    test.each(['volunteer', 'student'])(
      "Should/shouldn't show the description text for what we use the phone number for when userType=%s",
      (userType) => {
        const wrapper = getWrapper({
          user: {
            state: {
              userType,
            },
          },
        })
        expect(wrapper.find('.sms-consent .description').exists()).toEqual(
          userType === 'volunteer'
        )
      }
    )

    test.each(['volunteer', 'student'])(
      "Should/shouldn't show the deactivate account option when userType=%s",
      (userType) => {
        const wrapper = getWrapper({
          user: {
            state: {
              userType,
            },
          },
        })
        expect(
          wrapper.find('[data-testid="deactivate-account-toggle"]').exists()
        ).toEqual(userType === 'volunteer')
      }
    )

    test.each([
      [true, false],
      [false, true],
    ])(
      "Should show 'Remove phone number' option only if the user does not have the volunteer role",
      async (hasVolunteerRole, expected) => {
        const wrapper = getWrapper({
          user: {
            state: {
              phone: '+18187776543',
              roleContext: {
                roles: hasVolunteerRole
                  ? ['student', 'volunteer']
                  : ['student'],
              },
            },
          },
        })
        expect(
          wrapper.find('[data-testid="delete-phone-button"]').exists()
        ).toEqual(expected)
      }
    )

    test('Shows the grade level question for students', async () => {
      const wrapper = getWrapper({
        user: {
          state: {
            userType: 'student',
          },
        },
      })
      expect(
        wrapper.find('[data-testid="grade-level-select"]').isVisible()
      ).toEqual(true)
    })

    test.each([
      [undefined],
      [['A graduate student']],
      [['Working part-time', VolunteerOccupations.HIGH_SCHOOL_STUDENT]],
    ])(
      'Does not show the grade level question for volunteers (occupation: %j)',
      async (occupation) => {
        const wrapper = getWrapper({
          user: {
            state: {
              userType: 'volunteer',
              ...(occupation ? { occupation } : {}),
            },
          },
        })
        expect(
          wrapper.find('[data-testid="grade-level-select"]').exists()
        ).toEqual(false)
      }
    )
  })

  describe('Phone numbers', () => {
    /**
     * Helper function to click the button for editing/saving the profile
     */
    const clickEditSaveButton = async (wrapper: VueWrapper) => {
      wrapper.find('[data-testid="edit-profile-btn"]').trigger('click')
      await nextTick()
      await flushPromises()
    }

    test.each([
      ['volunteer', null, false],
      ['student', null, false],
      ['volunteer', '+18608660033', true],
      ['student', '+18608660033', true],
    ])(
      'Should only show sms consent checkbox if there is a phone number, regardless of userType',
      (userType, phone, expected) => {
        const wrapper = getWrapper({
          user: {
            state: {
              userType,
              phone,
            },
          },
        })
        expect(wrapper.find('#sms-consent-checkbox').exists()).toEqual(expected)
      }
    )

    it('Should not show SMS checkbox for students who have no phone number', () => {
      const wrapper = getWrapper({
        user: {
          state: {
            userType: 'student',
            phone: null,
          },
        },
      })
      expect(wrapper.find('#sms-consent-checkbox').exists()).toBeFalsy()
    })

    it('Should NOT open the SMS verification modal if the profile was saved with no changes to phone number', async () => {
      const wrapper = getWrapper({
        user: {
          state: {
            phone: '+18607889345',
          },
        },
      })
      // Enter edit mode and save (no) changes
      await clickEditSaveButton(wrapper)
      await clickEditSaveButton(wrapper)

      // Expect modal to pop open
      expect(
        wrapper.find('[data-testid="sms-verification-modal"]').exists()
      ).toBeFalsy()
    })

    it('should switch the phone button label back to "Edit" after saving', async () => {
      const wrapper = getWrapper({
        user: {
          state: {
            phone: '+18602124444',
            phoneVerified: true,
          },
        },
      })
      const button = () => wrapper.find('[data-testid="edit-profile-btn"]')
      expect(button().text()).toContain('Edit')

      await clickEditSaveButton(wrapper)
      expect(button().text()).toContain('Save')

      const { countryCodeInput, phoneNumberInput } = getPhoneInputs(wrapper)
      await countryCodeInput.setValue('+1')
      await phoneNumberInput.setValue('(212) 998-1123')
      await clickEditSaveButton(wrapper)
      expect(button().text()).toContain('Edit')
    })

    it('Should open the verification modal if the user changes their phone number', async () => {
      const wrapper = getWrapper({
        user: {
          state: {
            phone: '+18602124444',
            phoneVerified: true,
          },
        },
      })
      // Enter edit mode and save changes
      await clickEditSaveButton(wrapper)
      await nextTick()

      const { countryCodeInput, phoneNumberInput } = getPhoneInputs(wrapper)
      await countryCodeInput.setValue('+1')
      await phoneNumberInput.setValue('(212) 998-1123')
      await clickEditSaveButton(wrapper)
      await nextTick()

      // Expect modal to open
      expect(
        wrapper.find('[data-testid="sms-verification-modal"]').exists()
      ).toBeTruthy()
    })

    it('Should open the verification modal if the user adds a phone number for the first time', async () => {
      const wrapper = getWrapper({
        user: {
          state: {
            phone: null,
          },
        },
      })
      // Enter edit mode and save changes
      await clickEditSaveButton(wrapper)

      const { countryCodeInput, phoneNumberInput } = getPhoneInputs(wrapper)
      await countryCodeInput.setValue('+1')
      await phoneNumberInput.setValue('(212) 998-1123')
      await clickEditSaveButton(wrapper)
      await nextTick()

      // Expect modal to open
      expect(
        wrapper.find('[data-testid="sms-verification-modal"]').exists()
      ).toBeTruthy()
    })

    it('Should open the corresponding modal if a student clicks the Remove Phone button', async () => {
      const wrapper = getWrapper({
        user: {
          state: {
            phone: '+18609998765',
            userType: 'student',
          },
        },
      })
      await wrapper.find('[data-testid="delete-phone-button"]').trigger('click')
      expect(
        wrapper.find('[data-testid="remove-phone-confirmation-modal"]').exists()
      ).toBeTruthy()
    })

    it('Should not render the Remove Phone button if the user has no phone', async () => {
      const wrapper = getWrapper({
        user: { state: { phone: undefined, userType: 'student' } },
      })
      expect(
        wrapper.find('[data-testid="delete-phone-button"]').exists()
      ).toBeFalsy()
    })
  })

  describe('Online status', () => {
    const toggleInput = (wrapper: VueWrapper) =>
      wrapper.find<HTMLInputElement>(
        '[data-testid="online-status-toggle"] [data-testid="toggle-input"]'
      )
    const getVolunteerWrapper = (state: Record<string, unknown> = {}) =>
      getWrapper({
        user: { state: { userType: 'volunteer', ...state } },
      })

    beforeEach(() => {
      useFeatureFlagsStore().toggleFlags[
        POSTHOG_FEATURE_FLAGS.VOLUNTEERS_SHARE_ONLINE_STATUS
      ] = true
    })

    test('is on by default', () => {
      const wrapper = getVolunteerWrapper()

      expect(toggleInput(wrapper).element.checked).toBe(true)
    })

    test('shows the saved choice', () => {
      const wrapper = getVolunteerWrapper({ isSharingOnlineStatus: false })

      expect(toggleInput(wrapper).element.checked).toBe(false)
    })

    test.each([true, false])(
      'saves isSharingOnlineStatus %s when toggled',
      async (isSharingOnlineStatus) => {
        const wrapper = getVolunteerWrapper({
          isSharingOnlineStatus: !isSharingOnlineStatus,
        })

        await toggleInput(wrapper).setValue(isSharingOnlineStatus)
        await flushPromises()

        expect(UserService.setProfile).toHaveBeenCalledWith({
          isSharingOnlineStatus,
        })
      }
    )

    test('switches back when the save fails', async () => {
      vi.mocked(UserService.setProfile).mockRejectedValueOnce(
        new Error('offline')
      )
      const wrapper = getVolunteerWrapper()

      await toggleInput(wrapper).setValue(false)
      await flushPromises()

      expect(toggleInput(wrapper).element.checked).toBe(true)
    })

    test('is hidden for students', () => {
      const wrapper = getWrapper()

      expect(
        wrapper.find('[data-testid="online-status-toggle"]').exists()
      ).toBe(false)
    })
  })

  describe('Save errors', () => {
    const SMS_FALLBACK =
      'Something went wrong while updating your SMS consent. Please refresh the page and try again.'
    const LANGUAGE_FALLBACK =
      'Something went wrong while updating your preferred language. Please refresh the page and try again.'

    beforeEach(() => {
      UserService.setProfile = realSetProfile
    })

    test.each([
      [
        'shows clientMessage on a 4xx',
        networkErrorFromServer(422, {
          err: 'internal detail',
          clientMessage: "Phone number can't be empty if provided",
        }),
        "Phone number can't be empty if provided",
      ],
      [
        'shows the fallback on a 500 with no clientMessage',
        networkErrorFromServer(500, { err: 'asEditProfilePayload: bad key' }),
        SMS_FALLBACK,
      ],
      [
        'shows the fallback when clientMessage is empty',
        networkErrorFromServer(422, { err: 'x', clientMessage: '' }),
        SMS_FALLBACK,
      ],
      [
        'shows the fallback on a 4xx with no clientMessage',
        networkErrorFromServer(422, { err: 'internal detail' }),
        SMS_FALLBACK,
      ],
      [
        'keeps the message on a network failure',
        networkFailure(),
        'Network Error',
      ],
    ])('SMS consent save %s', async (_name, error, expected) => {
      vi.spyOn(NetworkService, 'setProfile').mockRejectedValue(error)
      const wrapper = getWrapper({ user: { state: { phone: '+18607889345' } } })

      await wrapper.get('[data-testid="sms-consent-checkbox"]').setValue(true)
      await flushPromises()

      expect(
        wrapper
          .getComponent<typeof IonToast>('[data-testid="profile-error-toast"]')
          .props('message')
      ).toBe(expected)
    })

    test.each([
      [
        'shows clientMessage on a 4xx',
        networkErrorFromServer(422, {
          err: 'x',
          clientMessage: 'Bad language',
        }),
        'Bad language',
      ],
      [
        'shows the fallback on a 500 with no clientMessage',
        networkErrorFromServer(500, { err: 'boom' }),
        LANGUAGE_FALLBACK,
      ],
      [
        'keeps the message on a network failure',
        networkFailure(),
        'Network Error',
      ],
    ])('preferred language error %s', async (_name, error, expected) => {
      vi.spyOn(NetworkService, 'setProfile').mockRejectedValue(error)
      const wrapper = getWrapper()

      wrapper
        .getComponent('[data-testid="preferred-language-select"]')
        .setValue('Spanish')
      await flushPromises()

      expect(
        wrapper
          .getComponent<typeof IonToast>('[data-testid="profile-error-toast"]')
          .props('message')
      ).toBe(expected)
    })
  })

  describe.skip('Muted Subject Alert Tests', async () => {
    const user = {
      state: {
        userType: 'volunteer',
        subjects: ['algebraOne', 'algebraTwo', 'biology'],
        activeSubjects: ['algebraOne', 'algebraTwo', 'biology'],
        mutedSubjectAlerts: [],
      },
    }

    const subjects = {
      algebraOne: {
        active: true,
        id: 1,
        displayOrder: 1,
        topicId: 1,
        topicDashboardOrder: 1,
        isComputedUnlock: false,
        displayName: 'Algebra 1',
        name: 'algebraOne',
        topicColor: '#E398E4',
        topicDisplayName: 'Math',
        topicName: 'math',
      },
      algebraTwo: {
        active: true,
        id: 2,
        displayOrder: 2,
        topicId: 1,
        topicDashboardOrder: 1,
        isComputedUnlock: false,
        displayName: 'Algebra 2',
        name: 'algebraTwo',
        topicColor: '#E398E4',
        topicDisplayName: 'Math',
        topicName: 'math',
      },
      biology: {
        active: true,
        id: 3,
        displayOrder: 3,
        topicId: 2,
        topicDashboardOrder: 2,
        isComputedUnlock: false,
        displayName: 'Biology',
        name: 'biology',
        topicColor: '#9675CE',
        topicDisplayName: 'Science',
        topicName: 'science',
      },
    }

    test.each([
      [true, true],
      [false, false],
    ])(
      'Should only show tutoring alerts column and toggle button when mute subject alert FF is on',
      (expected) => {
        const wrapper = getWrapper({
          user,
          subjects,
        })

        expect(
          wrapper.find('[data-testid="tutoring-alerts"]').exists()
        ).toEqual(expected)

        expect(wrapper.find('[data-testid="toggle-buttons"]').exists()).toEqual(
          expected
        )
      }
    )

    test.each<[string[], string | undefined, string | undefined]>([
      [[], 'true', undefined],
      [['algebraTwo'], undefined, 'true'],
    ])(
      'Should set toggle button value to false when subject is toggled off and true when it is toggled on',
      async (valueBeforeToggle, valueAfterToggle) => {
        const wrapper = getWrapper({
          user,
          subjects,
        })

        const clickEditSaveButton = async (wrapper: VueWrapper) => {
          wrapper.find('[data-testid="edit-profile-btn"]').trigger('click')
          await wrapper.vm.$nextTick()
        }

        const toggleMutedSubject = async (wrapper: VueWrapper) => {
          wrapper
            .find('[data-testid="toggle-button-algebraTwo"]')
            .trigger('change')
          await wrapper.vm.$nextTick()
        }

        //Before toggle
        expect(
          wrapper.find('[data-testid="toggle-button-algebraTwo"]').attributes()
            .value
        ).toEqual(valueBeforeToggle)

        await clickEditSaveButton(wrapper)
        await toggleMutedSubject(wrapper)
        await clickEditSaveButton(wrapper)

        //After toggle & save
        expect(
          wrapper.find('[data-testid="toggle-button-algebraTwo"]').attributes()
            .value
        ).toEqual(valueAfterToggle)
      }
    )
  })
})
