import type { Ref } from 'vue'
import AnalyticsService from '@/services/AnalyticsService'
import NetworkService from '@/services/NetworkService'
import { EVENTS } from '@/consts'
import type { SchoolPublic } from '@upchieve/api-contracts/eligibility'
import type { StudentEligibilityForm } from '@/composables/useStudentSignupForm'

export type SchoolResult = SchoolPublic | { cantFindSchool: true }

export const CANNOT_FIND_SCHOOL_TEXT = `Can't find your school?`

export function useStudentSchoolSearch(
  eligibility: Ref<StudentEligibilityForm>
) {
  let hasStartedSearchingForSchool = false

  function autocompleteSchool(input: string) {
    eligibility.value.highSchool = {}

    return new Promise<SchoolResult[]>((resolve) => {
      if (input.length < 3) {
        return resolve([])
      }

      if (!hasStartedSearchingForSchool) {
        AnalyticsService.captureEvent(EVENTS.STUDENT_SEARCHED_SCHOOL)
      }
      hasStartedSearchingForSchool = true

      NetworkService.searchSchool({ query: input })
        .then((response) => response.results)
        .then((schools) => {
          resolve([...schools, { cantFindSchool: true }])
        })
    })
  }

  function getSchoolDisplayName(school: SchoolResult) {
    if ('cantFindSchool' in school) {
      return
    }
    return `${school.name} (${school.city}, ${school.state})`
  }

  function handleSelectHighSchool(school: SchoolResult) {
    if ('value' in school && school.value === CANNOT_FIND_SCHOOL_TEXT) {
      AnalyticsService.captureEvent(EVENTS.STUDENT_CLICKED_CANT_FIND_SCHOOL)
    } else {
      AnalyticsService.captureEvent(EVENTS.STUDENT_SELECTED_SCHOOL)
      eligibility.value.highSchool = school
    }
  }

  return {
    CANNOT_FIND_SCHOOL_TEXT,
    autocompleteSchool,
    getSchoolDisplayName,
    handleSelectHighSchool,
  }
}
