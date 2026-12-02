import BackgroundInfoView from '@/views/BackgroundInfoView.vue'
import FormSchoolSearch from '@/components/FormSchoolSearch.vue'
import GradeLevelSelect from '@/components/GradeLevelSelect.vue'
import NetworkService from '@/services/NetworkService'
import AnalyticsService from '@/services/AnalyticsService'
import LoggerService from '@/services/LoggerService'
import { EVENTS } from '@/consts'
import {
  networkErrorFromServer,
  networkFailure,
} from '../helpers/network-error'
import { VolunteerOccupations } from '@/services/VolunteerService'
import { flushPromises, mount, VueWrapper } from '@vue/test-utils'
import type { Component } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useUserStore } from '@/stores/user'
import FormSearchableSelect from '@/components/FormInputs/FormSearchableSelect.vue'
import FormCheckBox from '@/components/FormCheckBox.vue'
import FormInput from '@/components/FormInput.vue'

type Form = {
  occupations?: string[]
  gradeLevel?: string
  country?: string
  state?: string
  city?: string
  company?: string
}

const HIGH_SCHOOLER_IN_US = {
  occupations: [VolunteerOccupations.HIGH_SCHOOL_STUDENT],
  gradeLevel: '11th',
  country: 'United States of America',
  state: 'CO',
  city: 'Denver',
}

function setStoreUser({
  hasExistingStudentSchool = false,
  user = {},
}: { hasExistingStudentSchool?: boolean; user?: object } = {}) {
  const storeUser = hasExistingStudentSchool
    ? {
        ...user,
        roleContext: { roles: ['student'] },
        studentSchoolId: 'school-1',
      }
    : user
  const userStore = useUserStore()
  userStore.setUser(storeUser)
  vi.spyOn(userStore, 'addToUser').mockImplementation(() => {})
}

async function getWrapper(
  storeOverrides: Parameters<typeof setStoreUser>[0] = {}
) {
  setStoreUser(storeOverrides)
  const wrapper = mount(BackgroundInfoView)
  await flushPromises()
  return wrapper
}

function field(wrapper: VueWrapper, component: Component, name: string) {
  return wrapper
    .findAllComponents(component)
    .find((c) => (c.props() as { name?: string }).name === name)!
}

async function setOccupations(wrapper: VueWrapper, occupations: string[]) {
  for (const occupation of Object.values(VolunteerOccupations))
    field(wrapper, FormCheckBox, occupation).vm.$emit(
      'update:modelValue',
      occupations.includes(occupation)
    )
  await flushPromises()
}

async function fillForm(wrapper: VueWrapper, form: Form) {
  if (form.country !== undefined) {
    field(wrapper, FormSearchableSelect, 'country-select').vm.$emit(
      'update:modelValue',
      form.country
    )
    await flushPromises()
  }
  if (form.state !== undefined) {
    field(wrapper, FormSearchableSelect, 'state-select').vm.$emit(
      'update:modelValue',
      form.state
    )
  }
  if (form.city !== undefined)
    field(wrapper, FormInput, 'city').vm.$emit('update:modelValue', form.city)
  if (form.occupations) await setOccupations(wrapper, form.occupations)
  if (form.company !== undefined)
    field(wrapper, FormInput, 'company').vm.$emit(
      'update:modelValue',
      form.company
    )
  if (form.gradeLevel !== undefined)
    wrapper
      .findComponent(GradeLevelSelect)
      .vm.$emit('update:modelValue', form.gradeLevel)
  await flushPromises()
}

function submitButton(wrapper: VueWrapper) {
  return wrapper.find('[data-testid="submit-bg-info"]')
}

async function submitForm(wrapper: VueWrapper) {
  await wrapper.find('form').trigger('submit')
  await flushPromises()
}

describe('BackgroundInfoView', () => {
  beforeEach(() => {
    vi.spyOn(NetworkService, 'getStudentSignupSources').mockResolvedValue({
      signupSources: [],
    })
    vi.spyOn(NetworkService, 'searchSchool').mockResolvedValue({ results: [] })
    vi.spyOn(NetworkService, 'addBackgroundInfo').mockResolvedValue(undefined)
  })

  it('blocks submitting while a US high schooler has no school', async () => {
    const wrapper = await getWrapper()
    await fillForm(wrapper, HIGH_SCHOOLER_IN_US)

    expect(submitButton(wrapper).attributes('disabled')).toBeDefined()
  })

  it('allows submitting once the high schooler picks a school', async () => {
    const wrapper = await getWrapper()
    await fillForm(wrapper, HIGH_SCHOOLER_IN_US)

    await wrapper
      .findComponent(FormSchoolSearch)
      .vm.$emit('update:modelValue', 'school-123')

    expect(submitButton(wrapper).attributes('disabled')).toBeUndefined()
  })

  it('allows submitting once the high schooler says they cannot find their school', async () => {
    const wrapper = await getWrapper()
    await fillForm(wrapper, HIGH_SCHOOLER_IN_US)

    await wrapper
      .findComponent(FormSchoolSearch)
      .vm.$emit('update:cannotFindSchool', true)

    expect(submitButton(wrapper).attributes('disabled')).toBeUndefined()
  })

  it('submits without a school when the high schooler cannot find theirs', async () => {
    const wrapper = await getWrapper()
    await fillForm(wrapper, HIGH_SCHOOLER_IN_US)

    await wrapper
      .findComponent(FormSchoolSearch)
      .vm.$emit('update:cannotFindSchool', true)
    await submitForm(wrapper)

    expect(NetworkService.addBackgroundInfo).toHaveBeenCalledWith(
      expect.objectContaining({ highSchoolId: null })
    )
  })

  it('resets the cannot-find flag when the school field is hidden and reshown', async () => {
    const wrapper = await getWrapper()
    await fillForm(wrapper, HIGH_SCHOOLER_IN_US)

    await wrapper
      .findComponent(FormSchoolSearch)
      .vm.$emit('update:cannotFindSchool', true)
    expect(submitButton(wrapper).attributes('disabled')).toBeUndefined()

    // unchecking "A high school student" unmounts FormSchoolSearch, losing
    // its own state - the parent's flag has to follow or a stale "can't
    // find my school" survives re-checking the occupation
    await setOccupations(wrapper, [])
    await setOccupations(wrapper, HIGH_SCHOOLER_IN_US.occupations)

    expect(submitButton(wrapper).attributes('disabled')).toBeDefined()
  })

  it('offers the cannot-find-school option instead of the form link', async () => {
    const wrapper = await getWrapper()
    await fillForm(wrapper, HIGH_SCHOOLER_IN_US)

    expect(
      wrapper.findComponent(FormSchoolSearch).props('allowCannotFindSchool')
    ).toBe(true)
  })

  it('hides the school field and does not block submitting when the account already has a student school', async () => {
    const wrapper = await getWrapper({ hasExistingStudentSchool: true })
    await fillForm(wrapper, HIGH_SCHOOLER_IN_US)

    expect(wrapper.findComponent(FormSchoolSearch).exists()).toBe(false)
    expect(
      wrapper.find('[data-testid="school-set-from-student-account"]').exists()
    ).toBe(true)
    expect(submitButton(wrapper).attributes('disabled')).toBeUndefined()
  })

  it('leaves highSchoolId out of the payload when the account already has a student school', async () => {
    const wrapper = await getWrapper({ hasExistingStudentSchool: true })
    await fillForm(wrapper, HIGH_SCHOOLER_IN_US)

    await submitForm(wrapper)

    const payload = (NetworkService.addBackgroundInfo as any).mock.calls.at(
      -1
    )[0]
    expect(payload.highSchoolId).toBeUndefined()
  })

  describe('with a profile already on file', () => {
    const user = {
      occupation: [
        VolunteerOccupations.HIGH_SCHOOL_STUDENT,
        VolunteerOccupations.WORKING_PART_TIME,
      ],
      gradeLevel: '11th',
      schoolId: 'school-on-file',
      schoolName: 'Lincoln High School',
    }

    it('starts from the stored occupations, grade and school', async () => {
      const wrapper = await getWrapper({ user })
      await fillForm(wrapper, { country: 'United States of America' })

      for (const occupation of user.occupation)
        expect(wrapper.find(`[id="${occupation}"]`).element).toHaveProperty(
          'checked',
          true
        )
      expect(wrapper.findComponent(GradeLevelSelect).props('modelValue')).toBe(
        '11th'
      )
      expect(
        wrapper.findComponent(FormSchoolSearch).props('defaultValue')
      ).toBe('Lincoln High School')
    })

    it('saves every prefilled occupation and the stored school', async () => {
      const wrapper = await getWrapper({ user })
      await fillForm(wrapper, {
        country: 'United States of America',
        state: 'CO',
        city: 'Denver',
        company: 'Acme',
      })

      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(NetworkService.addBackgroundInfo).toHaveBeenCalledWith(
        expect.objectContaining({
          occupation: user.occupation,
          gradeLevel: '11th',
          highSchoolId: 'school-on-file',
        })
      )
    })

    it('puts the stored school back when the school field is hidden and reshown', async () => {
      const wrapper = await getWrapper({ user })
      await fillForm(wrapper, {
        country: 'United States of America',
        state: 'CO',
        city: 'Denver',
        company: 'Acme',
      })
      await wrapper
        .findComponent(FormSchoolSearch)
        .vm.$emit('update:modelValue', null)
      expect(submitButton(wrapper).attributes('disabled')).toBeDefined()

      // the search box remounts showing the stored school
      await setOccupations(wrapper, [])
      await setOccupations(wrapper, user.occupation)

      expect(submitButton(wrapper).attributes('disabled')).toBeUndefined()
    })
  })

  async function submitFailingForm(rejection: Error) {
    vi.spyOn(NetworkService, 'addBackgroundInfo').mockRejectedValue(rejection)
    vi.spyOn(LoggerService, 'noticeError').mockImplementation(() => {})
    const capture = vi
      .spyOn(AnalyticsService, 'captureEvent')
      .mockImplementation(() => {})
    const wrapper = await getWrapper()
    await fillForm(wrapper, HIGH_SCHOOLER_IN_US)
    await wrapper
      .findComponent(FormSchoolSearch)
      .vm.$emit('update:cannotFindSchool', true)
    await submitForm(wrapper)
    return { wrapper, capture }
  }

  it.each([
    [
      'a server rejection',
      networkErrorFromServer(422, { err: 'Invalid occupation' }),
      'Request failed with status code 422',
    ],
    ['a network failure', networkFailure(), 'Network Error'],
  ])(
    'reports the error text to analytics on %s',
    async (_label, rejection, text) => {
      const { capture } = await submitFailingForm(rejection)

      expect(capture).toHaveBeenCalledWith(
        EVENTS.BACKGROUND_INFORMATION_ERROR,
        {
          error: text,
        }
      )
      expect(capture).not.toHaveBeenCalledWith(
        EVENTS.BACKGROUND_INFORMATION_COMPLETED,
        expect.anything()
      )
    }
  )

  it('shows the form error and lets the user retry when saving fails', async () => {
    const { wrapper, capture } = await submitFailingForm(
      networkErrorFromServer(422, { err: 'Invalid occupation' })
    )
    expect(
      wrapper.find('[data-testid="background-info-form-error"]').exists()
    ).toBe(true)

    vi.mocked(NetworkService.addBackgroundInfo).mockResolvedValue(undefined)
    await submitForm(wrapper)

    expect(NetworkService.addBackgroundInfo).toHaveBeenCalledTimes(2)
    expect(capture).toHaveBeenCalledWith(
      EVENTS.BACKGROUND_INFORMATION_COMPLETED,
      expect.anything()
    )
  })

  it('starts blank for a coach with nothing on file', async () => {
    const wrapper = await getWrapper()
    await fillForm(wrapper, {
      country: 'United States of America',
      occupations: [VolunteerOccupations.HIGH_SCHOOL_STUDENT],
    })

    expect(wrapper.findComponent(GradeLevelSelect).props('modelValue')).toBe('')
    expect(wrapper.findComponent(FormSchoolSearch).props('defaultValue')).toBe(
      ''
    )
  })
})
