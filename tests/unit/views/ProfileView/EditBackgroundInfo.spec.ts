import EditBackgroundInfo from '@/views/ProfileView/EditBackgroundInfo.vue'
import BackgroundInfoField from '@/components/BackgroundInfoField.vue'
import TutorInfoCard from '@/components/TutorInfoCard.vue'
import ShareInfoFieldsForm from '@/components/ShareInfoFieldsForm.vue'
import Modal from '@/components/Modal.vue'
import VolunteerShareInfoModal from '@/components/VolunteerShareInfoModal.vue'
import FormSchoolSearch from '@/components/FormSchoolSearch.vue'
import NetworkService from '@/services/NetworkService'
import UserService from '@/services/UserService'
import { VolunteerOccupations } from '@/services/VolunteerService'
import { it, describe, expect, vi, beforeEach } from 'vitest'
import { mount, VueWrapper, flushPromises } from '@vue/test-utils'
import { createStore } from 'vuex'
import { AxiosHeaders, type AxiosResponse } from 'axios'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'

function getWrapper(
  user = {},
  { hasExistingStudentSchool = false, isShowInfoOptInEnabled = true } = {}
) {
  useFeatureFlagsStore().toggleFlags[
    POSTHOG_FEATURE_FLAGS.SHOW_VOLUNTEER_OPT_IN_TO_SHARE_INFO
  ] = isShowInfoOptInEnabled
  const store = createStore({
    modules: {
      user: {
        namespaced: true,
        state: { user },
        getters: {
          hasExistingStudentSchool: () => hasExistingStudentSchool,
        },
        mutations: {
          updateUser(state, updates) {
            state.user = { ...state.user, ...updates }
          },
        },
        actions: {
          addToUser({ commit }, updates) {
            commit('updateUser', updates)
          },
          fetchUser: vi.fn(),
        },
      },
    },
  })
  return mount(EditBackgroundInfo, {
    global: { plugins: [store] },
    attachTo: document.body,
  })
}

function editButton(wrapper: VueWrapper) {
  return wrapper.find('[data-testid="edit-background-info-btn"]')
}

const EMPTY_RESPONSE: AxiosResponse<void> = {
  data: undefined,
  status: 200,
  statusText: 'OK',
  headers: {},
  config: { headers: new AxiosHeaders() },
}

describe('EditBackgroundInfo', () => {
  beforeEach(() => {
    vi.spyOn(NetworkService, 'setProfile').mockResolvedValue(EMPTY_RESPONSE)
    vi.spyOn(NetworkService, 'setShareInfoModalDismissed').mockResolvedValue({
      shareInfoModalDismissedAt: '2026-11-04T12:00:00.000Z',
    })
    vi.spyOn(UserService, 'setProfile').mockImplementation((data, store) =>
      NetworkService.setProfile(data).then(() =>
        store.dispatch('user/addToUser', data)
      )
    )
    ;(NetworkService.setProfile as any).mockClear()
  })

  it('starts in read mode showing a fallback message when there is no occupation data', () => {
    const wrapper = getWrapper({})

    expect(wrapper.text()).toContain('No background information provided')
    expect(wrapper.findComponent(BackgroundInfoField).isVisible()).toBe(false)
    expect(editButton(wrapper).text()).toBe('Edit')
  })

  it('shows existing occupation info in read mode, gated by occupation type', () => {
    const wrapper = getWrapper({
      occupation: [VolunteerOccupations.WORKING_FULL_TIME],
      company: 'Acme',
      college: 'Umass',
      gradeLevel: '10th grade',
    })

    expect(wrapper.text()).toContain(VolunteerOccupations.WORKING_FULL_TIME)
    expect(wrapper.text()).toContain('Company: Acme')
    // college/gradeLevel are stale for a full-time worker, so they're hidden
    expect(wrapper.text()).not.toContain('College/university')
    expect(wrapper.text()).not.toContain('Grade level')
  })

  it('switches to edit mode on Edit click, revealing the BackgroundInfoField form', async () => {
    const wrapper = getWrapper({ publicProfileKeys: ['numSessionsTutored'] })

    await editButton(wrapper).trigger('click')

    expect(editButton(wrapper).text()).toBe('Save')
    expect(wrapper.findComponent(BackgroundInfoField).isVisible()).toBe(true)
    // The last card is the edit form's preview; the read-mode one is hidden
    expect(wrapper.findAllComponents(TutorInfoCard).at(-1)!.isVisible()).toBe(
      true
    )
  })

  it('blocks saving and shows a validation error when no occupation is selected', async () => {
    const wrapper = getWrapper({})

    await editButton(wrapper).trigger('click')
    await editButton(wrapper).trigger('click')

    expect(NetworkService.setProfile).not.toHaveBeenCalled()
    expect(
      wrapper.find('[data-testid="occupation-required-error"]').exists()
    ).toBe(true)
    // stays in edit mode
    expect(editButton(wrapper).text()).toBe('Save')
  })

  it('saves the selected occupation info and returns to read mode', async () => {
    const wrapper = getWrapper({ country: 'Canada', city: 'Toronto' })

    await editButton(wrapper).trigger('click')
    await wrapper
      .find(`[data-testid="${VolunteerOccupations.WORKING_PART_TIME}"]`)
      .setValue(true)
    await wrapper.find('input[name="company"]').setValue('Acme')

    await editButton(wrapper).trigger('click')
    await flushPromises()

    expect(NetworkService.setProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        occupation: [VolunteerOccupations.WORKING_PART_TIME],
        company: 'Acme',
      })
    )
    expect(editButton(wrapper).text()).toBe('Edit')
    expect(wrapper.emitted('success')).toBeTruthy()
    expect(wrapper.text()).toContain('Company: Acme')
  })

  it('sends schoolId when saving a US high school student', async () => {
    const wrapper = getWrapper({
      occupation: [VolunteerOccupations.HIGH_SCHOOL_STUDENT],
      country: 'United States of America',
      state: 'New York',
      city: 'New York',
      schoolId: 'school-123',
    })

    await editButton(wrapper).trigger('click')
    await editButton(wrapper).trigger('click')

    expect(NetworkService.setProfile).toHaveBeenCalledWith(
      expect.objectContaining({ schoolId: 'school-123' })
    )
  })

  it('clears schoolId when saving an international high school student', async () => {
    const wrapper = getWrapper({
      occupation: [VolunteerOccupations.HIGH_SCHOOL_STUDENT],
      country: 'Canada',
      city: 'Toronto',
      schoolId: 'school-123',
      schoolName: 'Central High',
    })

    await editButton(wrapper).trigger('click')
    await editButton(wrapper).trigger('click')

    expect(NetworkService.setProfile).toHaveBeenCalledWith(
      expect.objectContaining({ schoolId: null })
    )
    expect(wrapper.text()).not.toContain('School: Central High')
  })

  it('clears the existing school when the coach says they cannot find it', async () => {
    const wrapper = getWrapper({
      occupation: [VolunteerOccupations.HIGH_SCHOOL_STUDENT],
      country: 'United States of America',
      state: 'New York',
      city: 'New York',
      schoolId: 'school-123',
      schoolName: 'Central High',
    })

    await editButton(wrapper).trigger('click')
    await wrapper
      .findComponent(FormSchoolSearch)
      .vm.$emit('update:modelValue', null)
    await wrapper
      .findComponent(FormSchoolSearch)
      .vm.$emit('update:cannotFindSchool', true)
    await wrapper
      .findComponent(FormSchoolSearch)
      .vm.$emit('selected-school-name', '')
    await wrapper.vm.$nextTick()
    await editButton(wrapper).trigger('click')
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()

    expect(NetworkService.setProfile).toHaveBeenCalledWith(
      expect.objectContaining({ schoolId: null })
    )
    expect(wrapper.text()).not.toContain('School: Central High')
  })

  it('blocks saving when a US high schooler has not selected a school or said they cannot find it', async () => {
    const wrapper = getWrapper({
      occupation: [VolunteerOccupations.HIGH_SCHOOL_STUDENT],
      country: 'United States of America',
      state: 'New York',
      city: 'New York',
    })

    await editButton(wrapper).trigger('click')
    await editButton(wrapper).trigger('click')

    expect(NetworkService.setProfile).not.toHaveBeenCalled()
    expect(wrapper.find('[data-testid="school-required-error"]').exists()).toBe(
      true
    )
    expect(editButton(wrapper).text()).toBe('Save')
  })

  it('allows saving a US high schooler who says they cannot find their school', async () => {
    const wrapper = getWrapper({
      occupation: [VolunteerOccupations.HIGH_SCHOOL_STUDENT],
      country: 'United States of America',
      state: 'New York',
      city: 'New York',
    })

    await editButton(wrapper).trigger('click')
    const schoolSearch = wrapper.findComponent(FormSchoolSearch)
    await schoolSearch.vm.$emit('update:modelValue', null)
    await schoolSearch.vm.$emit('update:cannotFindSchool', true)
    await schoolSearch.vm.$emit('selected-school-name', '')
    await editButton(wrapper).trigger('click')
    await flushPromises()

    expect(NetworkService.setProfile).toHaveBeenCalledWith(
      expect.objectContaining({ schoolId: null })
    )
    expect(editButton(wrapper).text()).toBe('Edit')
  })

  it('hides school search and leaves schoolId out of the save payload when the account already has a student school', async () => {
    const wrapper = getWrapper(
      {
        occupation: [VolunteerOccupations.HIGH_SCHOOL_STUDENT],
        country: 'United States of America',
        state: 'New York',
        city: 'New York',
        schoolId: 'school-123',
        schoolName: 'Central High',
      },
      { hasExistingStudentSchool: true }
    )

    await editButton(wrapper).trigger('click')
    expect(wrapper.findComponent(FormSchoolSearch).exists()).toBe(false)

    await editButton(wrapper).trigger('click')
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()

    const payload = (NetworkService.setProfile as any).mock.calls.at(-1)[0]
    expect(Object.hasOwn(payload, 'schoolId')).toBe(false)
    expect(wrapper.text()).toContain('School: Central High')
  })

  it('does not clear the student-owned school when unchecking the high-school occupation', async () => {
    const wrapper = getWrapper(
      {
        occupation: [
          VolunteerOccupations.HIGH_SCHOOL_STUDENT,
          VolunteerOccupations.WORKING_PART_TIME,
        ],
        country: 'United States of America',
        state: 'New York',
        city: 'New York',
        schoolId: 'school-123',
        schoolName: 'Central High',
      },
      { hasExistingStudentSchool: true }
    )

    await editButton(wrapper).trigger('click')
    await wrapper
      .find(`[data-testid="${VolunteerOccupations.HIGH_SCHOOL_STUDENT}"]`)
      .setValue(false)
    await editButton(wrapper).trigger('click')
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()

    const payload = (NetworkService.setProfile as any).mock.calls.at(-1)[0]
    expect(Object.hasOwn(payload, 'schoolId')).toBe(false)
  })

  it('reverts to the previous values and stays in edit mode when saving fails', async () => {
    vi.spyOn(NetworkService, 'setProfile').mockRejectedValue(
      new Error('network error')
    )
    const wrapper = getWrapper({
      occupation: [VolunteerOccupations.CAREGIVER],
      country: 'Canada',
      city: 'Toronto',
    })

    await editButton(wrapper).trigger('click')
    await wrapper
      .find(`[data-testid="${VolunteerOccupations.RETIRED}"]`)
      .setValue(true)

    await editButton(wrapper).trigger('click')
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()

    expect(wrapper.emitted('error')).toBeTruthy()
    // stays in edit mode with the in-progress selection intact, so the user
    // can retry without re-entering everything
    expect(editButton(wrapper).text()).toBe('Save')
    expect(
      wrapper.find<HTMLInputElement>(
        `[data-testid="${VolunteerOccupations.RETIRED}"]`
      ).element.checked
    ).toBe(true)
    expect(
      wrapper.find<HTMLInputElement>(
        `[data-testid="${VolunteerOccupations.CAREGIVER}"]`
      ).element.checked
    ).toBe(true)
  })

  it('saves the edited share-info selection together with background info', async () => {
    const wrapper = getWrapper({
      occupation: [VolunteerOccupations.WORKING_PART_TIME],
      country: 'Canada',
      city: 'Toronto',
      publicProfileKeys: [
        'occupation',
        'numSessionsTutored',
        'numStudentsHelped',
        'totalVolunteerHours',
      ],
    })

    await editButton(wrapper).trigger('click')
    await wrapper
      .find('[data-testid="occupation"] input[type="checkbox"]')
      .setValue(false)

    await editButton(wrapper).trigger('click')
    await flushPromises()

    expect(NetworkService.setProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        publicProfileKeys: [
          'numSessionsTutored',
          'numStudentsHelped',
          'totalVolunteerHours',
        ],
      })
    )
    expect(editButton(wrapper).text()).toBe('Edit')
    expect(
      Object.keys(wrapper.findComponent(TutorInfoCard).props('info'))
    ).toEqual([
      'numSessionsTutored',
      'numStudentsHelped',
      'totalVolunteerHours',
    ])
  })

  it('shows a fallback message in place of the Tutor Info Card if opted out of sharing info', async () => {
    const wrapper = getWrapper({
      occupation: [VolunteerOccupations.WORKING_PART_TIME],
      country: 'Canada',
      city: 'Toronto',
      publicProfileKeys: ['occupation'],
    })

    expect(wrapper.findComponent(TutorInfoCard).exists()).toBe(true)

    await editButton(wrapper).trigger('click')
    await wrapper
      .find('[data-testid="occupation"] input[type="checkbox"]')
      .setValue(false)

    await editButton(wrapper).trigger('click')
    await flushPromises()

    expect(NetworkService.setProfile).toHaveBeenCalledWith(
      expect.objectContaining({ publicProfileKeys: [] })
    )

    expect(wrapper.text()).toContain('Information shared with students')
    expect(wrapper.findComponent(TutorInfoCard).exists()).toBe(false)
    expect(wrapper.text()).toContain(
      'Nothing will be shared with your students.'
    )
  })

  describe('shared online status in read mode', () => {
    const COACH = {
      occupation: [VolunteerOccupations.WORKING_PART_TIME],
      country: 'Canada',
      city: 'Toronto',
    }
    const STATUS_LINE = '[data-testid="shared-online-status"]'

    it('shows online status below the info card when both are shared', () => {
      const wrapper = getWrapper({
        ...COACH,
        publicProfileKeys: ['occupation', 'onlineStatus'],
      })

      expect(
        Object.keys(wrapper.findComponent(TutorInfoCard).props('info'))
      ).toEqual(['occupation'])
      expect(wrapper.find(STATUS_LINE).text()).toBe(
        "Students can see when you're online, in a session, or offline."
      )
    })

    it('shows online status without an empty card when it is all that is shared', () => {
      const wrapper = getWrapper({
        ...COACH,
        publicProfileKeys: ['onlineStatus'],
      })

      expect(wrapper.findComponent(TutorInfoCard).exists()).toBe(false)
      expect(wrapper.find(STATUS_LINE).exists()).toBe(true)
      expect(wrapper.text()).not.toContain('Nothing will be shared')
      expect(wrapper.find('[data-testid="share-info-prompt"]').exists()).toBe(
        false
      )
    })

    it('shows no online status line when the coach has not shared it', () => {
      const wrapper = getWrapper({
        ...COACH,
        publicProfileKeys: ['occupation'],
      })

      expect(wrapper.find(STATUS_LINE).exists()).toBe(false)
    })
  })

  it('hides the share-info sections when the feature flag is off', async () => {
    const wrapper = getWrapper(
      {
        occupation: [VolunteerOccupations.WORKING_PART_TIME],
        country: 'Canada',
        city: 'Toronto',
        publicProfileKeys: ['occupation'],
      },
      { isShowInfoOptInEnabled: false }
    )

    expect(wrapper.text()).not.toContain('Information shared with students')
    expect(wrapper.findComponent(TutorInfoCard).exists()).toBe(false)

    await editButton(wrapper).trigger('click')

    expect(wrapper.text()).not.toContain('Share With Your Students')
  })

  describe('a coach who has not chosen what to share', () => {
    const UNDECIDED_COACH = {
      id: 'coach-1',
      occupation: [VolunteerOccupations.WORKING_PART_TIME],
      country: 'Canada',
      city: 'Toronto',
    }
    const prompt = (wrapper: VueWrapper) =>
      wrapper.find('[data-testid="share-info-prompt"]')

    it('shows a callout asking them to choose, without inline toggles', () => {
      const wrapper = getWrapper(UNDECIDED_COACH)

      expect(prompt(wrapper).exists()).toBe(true)
      expect(prompt(wrapper).text()).toContain(
        'New: help students get to know you'
      )
      expect(
        prompt(wrapper)
          .find('[data-testid="share-info-prompt-button"]')
          .exists()
      ).toBe(true)
      expect(prompt(wrapper).findComponent(ShareInfoFieldsForm).exists()).toBe(
        false
      )
    })

    it('does not prompt a coach who chose to share nothing', () => {
      const wrapper = getWrapper({ ...UNDECIDED_COACH, publicProfileKeys: [] })

      expect(prompt(wrapper).exists()).toBe(false)
      expect(wrapper.text()).toContain(
        'Nothing will be shared with your students.'
      )
    })

    it('opens the share modal with only online status on for an adult coach', async () => {
      const wrapper = getWrapper(UNDECIDED_COACH)

      await prompt(wrapper)
        .find('[data-testid="share-info-prompt-button"]')
        .trigger('click')

      const modal = wrapper.findComponent(VolunteerShareInfoModal)
      expect(modal.exists()).toBe(true)
      expect(modal.findComponent(TutorInfoCard).exists()).toBe(false)
      expect(
        modal.find('[data-testid="share-info-online-status-preview"]').exists()
      ).toBe(true)
      expect(
        modal
          .find('[data-testid="share-info-select-all"]')
          .attributes('aria-hidden')
      ).toBe('false')
    })

    it('saves online status when they keep the modal defaults', async () => {
      const wrapper = getWrapper(UNDECIDED_COACH)

      await prompt(wrapper)
        .find('[data-testid="share-info-prompt-button"]')
        .trigger('click')
      const modal = wrapper.findComponent(VolunteerShareInfoModal)
      await modal.find('.uc-form-button').trigger('click')
      await flushPromises()

      expect(NetworkService.setProfile).toHaveBeenCalledWith({
        publicProfileKeys: ['onlineStatus'],
      })
    })

    it('saves their choice from the modal and stops prompting', async () => {
      const wrapper = getWrapper(UNDECIDED_COACH)

      await prompt(wrapper)
        .find('[data-testid="share-info-prompt-button"]')
        .trigger('click')
      const modal = wrapper.findComponent(VolunteerShareInfoModal)
      await modal.find('[data-testid="share-info-select-all"]').trigger('click')
      await modal.find('.uc-form-button').trigger('click')
      await flushPromises()

      expect(NetworkService.setProfile).toHaveBeenCalledWith({
        publicProfileKeys: [
          'occupation',
          'numSessionsTutored',
          'numStudentsHelped',
          'totalVolunteerHours',
          'onlineStatus',
        ],
      })
      expect(wrapper.findComponent(VolunteerShareInfoModal).exists()).toBe(
        false
      )
      expect(prompt(wrapper).exists()).toBe(false)
    })

    it('shows the choice they saved in the modal when they then edit their profile', async () => {
      const wrapper = getWrapper(UNDECIDED_COACH)

      await prompt(wrapper)
        .find('[data-testid="share-info-prompt-button"]')
        .trigger('click')
      const modal = wrapper.findComponent(VolunteerShareInfoModal)
      await modal.find('[data-testid="share-info-select-all"]').trigger('click')
      await modal.find('.uc-form-button').trigger('click')
      await flushPromises()
      await editButton(wrapper).trigger('click')

      const editForm = wrapper.findComponent(ShareInfoFieldsForm)
      for (const key of [
        'occupation',
        'numSessionsTutored',
        'numStudentsHelped',
        'totalVolunteerHours',
      ]) {
        const toggle = editForm.find(
          `[data-testid="${key}"] [data-testid="toggle-input"]`
        )
        expect((toggle.element as HTMLInputElement).checked).toBe(true)
      }
    })

    it('saves nothing and keeps prompting when they dismiss the modal', async () => {
      const wrapper = getWrapper(UNDECIDED_COACH)

      await prompt(wrapper)
        .find('[data-testid="share-info-prompt-button"]')
        .trigger('click')
      const dismiss = wrapper
        .findComponent(VolunteerShareInfoModal)
        .findComponent(Modal)
        .props('closeModal') as () => void
      dismiss()
      await flushPromises()

      expect(NetworkService.setProfile).not.toHaveBeenCalled()
      expect(NetworkService.setShareInfoModalDismissed).not.toHaveBeenCalled()
      expect(wrapper.findComponent(VolunteerShareInfoModal).exists()).toBe(
        false
      )
      expect(prompt(wrapper).exists()).toBe(true)
    })

    it('does not save sharing when they turn a field on and back off', async () => {
      const wrapper = getWrapper(UNDECIDED_COACH)

      await editButton(wrapper).trigger('click')
      const toggle = wrapper
        .findComponent(ShareInfoFieldsForm)
        .find('[data-testid="occupation"] [data-testid="toggle-input"]')
      await toggle.setValue(true)
      await toggle.setValue(false)
      await editButton(wrapper).trigger('click')
      await flushPromises()

      expect(NetworkService.setProfile).toHaveBeenCalledTimes(1)
      expect(NetworkService.setProfile).not.toHaveBeenCalledWith(
        expect.objectContaining({ publicProfileKeys: expect.anything() })
      )
      expect(prompt(wrapper).exists()).toBe(true)
    })

    it('does not save sharing when they edit background info without touching it', async () => {
      const wrapper = getWrapper(UNDECIDED_COACH)

      await editButton(wrapper).trigger('click')
      await editButton(wrapper).trigger('click')
      await flushPromises()

      expect(NetworkService.setProfile).toHaveBeenCalledTimes(1)
      expect(NetworkService.setProfile).not.toHaveBeenCalledWith(
        expect.objectContaining({ publicProfileKeys: expect.anything() })
      )
      expect(prompt(wrapper).exists()).toBe(true)
    })
  })
})
