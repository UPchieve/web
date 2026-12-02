import { computed, ref, type Component } from 'vue'
import { defineStore } from 'pinia'
import Case from 'case'
import { some } from 'lodash-es'
import StudentIcon from '@/assets/user_avatars/student-icon.svg'
import TeacherIcon from '@/assets/user_avatars/teacher-icon.svg'
import VolunteerIcon from '@/assets/user_avatars/volunteer-icon.svg'
import AmbassadorIcon from '@/assets/user_avatars/ambassador-icon.svg'
import {
  isStudentUserType,
  isTeacherUserType,
  isVolunteerUserType,
} from '@/utils/user-type'
import { VolunteerOccupations } from '@/services/VolunteerService'
import UserService from '@/services/UserService'
import { isNetworkError } from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import FeatureFlagService from '@/services/FeatureFlagService'
import AnalyticsService from '@/services/AnalyticsService'
import { useNthsStore } from '@/stores/nths'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useSessionStore } from '@/stores/session'

export const useUserStore = defineStore('user', () => {
  const user = ref<Record<string, any>>({})
  const hasSharedMilestone = ref(false)

  const gradeLevel = computed(() => user.value.gradeLevel)
  const isVolunteerInHighSchool = computed(() =>
    user.value.occupation?.includes(VolunteerOccupations.HIGH_SCHOOL_STUDENT)
  )

  const userType = computed<string>(() => user.value.userType)
  const userRoles = computed<string[]>(
    () => user.value.roleContext?.roles ?? [user.value.userType]
  )
  const isVolunteer = computed(() => isVolunteerUserType(user.value.userType))
  const isStudent = computed(() => isStudentUserType(user.value.userType))
  const isTeacher = computed(() => isTeacherUserType(user.value.userType))
  const isAdmin = computed(() => user.value.isAdmin)

  const firstName = computed<string>(
    () => user.value.firstname || Case.capital(userType.value)
  )
  const lastName = computed<string>(() => user.value.lastname)
  const fullName = computed(() => [firstName.value, lastName.value].join(' '))

  const isStudentVolunteer = computed(
    () =>
      userRoles.value.includes('student') &&
      userRoles.value.includes('volunteer')
  )
  const shouldForceStudentMode = computed(
    () =>
      useFeatureFlagsStore().isStudentCoachModeBlocked &&
      isStudentVolunteer.value &&
      isVolunteer.value
  )
  const hasStudentRole = computed(() => userRoles.value.includes('student'))
  // the student role owns this school, so the volunteer forms show it as
  // already on file instead of asking for it again
  const hasExistingStudentSchool = computed(
    () => hasStudentRole.value && !!user.value.studentSchoolId
  )
  const hasVolunteerRole = computed(() => userRoles.value.includes('volunteer'))
  const hasTeacherRole = computed(() => userRoles.value.includes('teacher'))
  const hasAmbassadorRole = computed(() =>
    userRoles.value.includes('ambassador')
  )
  const isVolunteerProgramAmbassador = computed(
    () => hasAmbassadorRole.value && hasVolunteerRole.value
  )
  const isVolunteerReferralAmbassador = computed(
    () =>
      user.value?.numReferredVolunteers &&
      user.value?.numReferredVolunteers >= 5
  )
  const isAmbassador = computed(
    () =>
      isVolunteerReferralAmbassador.value || isVolunteerProgramAmbassador.value
  )
  const showAmbassadorTitle = computed(
    () => hasVolunteerRole.value && isAmbassador.value
  )

  const avatar = computed(
    (): { component: Component | string; id: string } | undefined => {
      if (showAmbassadorTitle.value) {
        return { component: AmbassadorIcon, id: 'ambassador-avatar' }
      } else if (isVolunteer.value) {
        return { component: VolunteerIcon, id: 'volunteer-avatar' }
      } else if (isStudent.value) {
        return { component: StudentIcon, id: 'student-avatar' }
      } else if (isTeacher.value) {
        return { component: TeacherIcon, id: 'teacher-avatar' }
      }
      return undefined
    }
  )

  const isAuthenticated = computed(() => !!(user.value && user.value.id))
  const isVerified = computed(() => user.value.verified)

  const hasCertification = computed(
    () =>
      (certKey: string): boolean =>
        Object.entries(user.value.certifications).some(
          (certInfo: [string, any]) =>
            certInfo[0] === certKey && certInfo[1].passed
        )
  )

  const hasASubjectCertification = computed(() => {
    const certs = Object.assign({}, user.value.certifications)
    // TODO: Eventually clean this up. This is manually excluding all of the non-subject certs.
    // We should have the backend pass whether something is a subject cert or not.
    delete certs.upchieve101
    delete certs.dei
    delete certs.communitySafety
    delete certs.coachingStrategies
    delete certs.academicIntegrity
    return some(certs, { passed: true })
  })

  const hasCompletedVolunteerTraining = computed<boolean>(
    () => user.value?.hasCompletedVolunteerTraining ?? false
  )
  const hasSelectedAvailability = computed(
    () => !!user.value.availabilityLastModifiedAt
  )

  const isAutoFlowUser = computed(
    () =>
      !user.value.isOnboarded &&
      isVolunteer.value &&
      !hasASubjectCertification.value &&
      !hasStudentRole.value
  )
  const isQuizStudyMaterialUser = computed(
    () =>
      isVolunteer.value &&
      !user.value.isOnboarded &&
      !hasASubjectCertification.value
  )
  const showDashboardRedesign = computed(
    () => isStudent.value && useFeatureFlagsStore().showDashboardRedesign
  )

  // Returns a function so callers always read the latest user properties
  // when they feed feature flag evaluation.
  const getUserPropsForAnalytics = computed(() => () => {
    const u = user.value
    let userProps: Record<string, unknown> = {
      ucId: u.id,
      userType: u.userType,
      createdAt: u.createdAt,
      totalSessions: u.pastSessions?.length ?? 0,
      banType: u.banType,
      isTestUser: u.isTestUser,
      hasStudentRole: hasStudentRole.value,
      hasVolunteerRole: hasVolunteerRole.value,
      hasTeacherRole: hasTeacherRole.value,
      occupation: u.occupation?.join(', '),
      lastActivityAt: u.lastActivityAt,
      gradeLevel: u.gradeLevel ?? null,
    }
    userProps.partner = u.volunteerPartnerOrg ?? u.studentPartnerOrg
    if (!userProps.partner) delete userProps.partner

    if (u.isSchoolPartner) {
      // schoolPartner duplicates partnerSchoolName and stays only because existing PostHog
      // flags, cohorts or insights may filter on it. Remove it once they've moved over.
      userProps.schoolPartner = u.schoolName
      userProps.partnerSchoolId = u.schoolId
      userProps.partnerSchoolName = u.schoolName
    }

    if (u?.ratings) {
      // Old schema for accounts w/ only one role (student or volunteer)
      userProps.averageRatingSelfReported =
        u.ratings?.selfReportedRating?.average ?? 0
      userProps.averageRatingPartnerReported =
        u.ratings?.partnerReportedRating?.average ?? 0
      userProps.totalSelfReportedRatings =
        u.ratings?.selfReportedRating?.total ?? 0
      userProps.totalPartnerReportedRatings =
        u.ratings?.partnerReportedRating?.total ?? 0

      // New schema for accounts w/ multiple roles
      userProps.averageSelfReportedStudentRating =
        u.ratings?.selfReportedStudentRating?.average ?? 0
      userProps.totalSelfReportedStudentRatings =
        u.ratings?.selfReportedStudentRating?.total ?? 0
      userProps.averageSelfReportedVolunteerRating =
        u.ratings?.selfReportedVolunteerRating?.average ?? 0
      userProps.totalSelfReportedVolunteerRatings =
        u.ratings?.selfReportedVolunteerRating?.total ?? 0
      userProps.averagePartnerReportedStudentRating =
        u.ratings?.partnerReportedStudentRating?.average ?? 0
      userProps.totalPartnerReportedStudentRatings =
        u.ratings?.partnerReportedStudentRating?.total ?? 0
      userProps.averagePartnerReportedVolunteerRating =
        u.ratings?.partnerReportedVolunteerRating?.average ?? 0
      userProps.totalPartnerReportedVolunteerRatings =
        u.ratings?.partnerReportedVolunteerRating?.total ?? 0
    }

    if (hasVolunteerRole.value) {
      userProps.onboarded = u.isOnboarded
      userProps.approved = u.isApproved
      userProps.sessionsAsTutor = u.sessionsAsTutor

      const certificationInfo = Object.entries(u.certifications ?? {}).reduce<
        Record<string, boolean>
      >((acc, [subject, quizInfo]: [string, any]) => {
        acc[subject] = quizInfo.passed
        return acc
      }, {})
      const certifications = Object.entries(certificationInfo)
        .filter((entry) => entry[1])
        .map((entry) => entry[0])

      // Send up certifications as both an array of strings (new) and individual properties per subject (legacy)
      userProps = {
        ...userProps,
        certifications,
        ...certificationInfo,
        hasSubjectCertification: hasASubjectCertification.value,
      }
    }

    if (hasStudentRole.value || hasTeacherRole.value) {
      userProps.usesGoogle = !!u.usesGoogle
      userProps.usesClever = !!u.usesClever
      userProps.usesClassLink = !!u.usesClassLink
    }

    const nths = useNthsStore()
    if (nths.NTHSGroups.length) {
      userProps.NTHSGroupId = nths.NTHSGroups[0].groupInfo.id
    }

    return userProps
  })

  const showNationalPhoneNumbersOnly = computed(() => isStudent.value)
  const banType = computed(() => user.value?.banType ?? null)

  function setUser(newUser: Record<string, any> = {}) {
    user.value = newUser
  }

  function setHasSharedMilestone(value: boolean) {
    hasSharedMilestone.value = value
  }

  function clear() {
    setUser({})
    useSessionStore().clearSession()
  }

  function fetchUser() {
    return UserService.getUser()
      .then((fetchedUser) => {
        setUser(fetchedUser)
      })
      .catch((err) => {
        LoggerService.noticeError(err)
        // Erase the user only if not authenticated. On any other failure keep
        // the user we already have: an empty user reads as logged out and
        // unverified everywhere in the app.
        if (isNetworkError(err) && err.status === 401) {
          setUser({})
        }
        throw err
      })
  }

  function updateAvailability(availability: unknown) {
    if (availability) {
      user.value.availability = availability
    }
  }

  function updateTimezone(timezone: string) {
    if (timezone) {
      user.value.timezone = timezone
    }
  }

  function addToUser(data: Record<string, unknown>) {
    const previousUser = user.value
    setUser({ ...previousUser, ...data })
    // Flag evaluation reads person properties, so refresh them after each change
    const personProps = getUserPropsForAnalytics.value()
    FeatureFlagService.setPersonPropertiesForFlags(personProps)
    AnalyticsService.identify(previousUser.id, personProps)
  }

  function addCertification({
    certificationName,
    certificationInfo,
  }: {
    certificationName: string
    certificationInfo: unknown
  }) {
    const updatedCerts = {
      ...(user.value.certifications ?? {}),
      [certificationName]: certificationInfo,
    }
    addToUser({
      certifications: updatedCerts,
    })
  }

  return {
    user,
    hasSharedMilestone,
    gradeLevel,
    isVolunteerInHighSchool,
    avatar,
    firstName,
    lastName,
    fullName,
    userType,
    userRoles,
    isVolunteer,
    isStudent,
    isTeacher,
    isAdmin,
    isStudentVolunteer,
    shouldForceStudentMode,
    hasStudentRole,
    hasExistingStudentSchool,
    hasVolunteerRole,
    hasTeacherRole,
    hasAmbassadorRole,
    isVolunteerProgramAmbassador,
    isVolunteerReferralAmbassador,
    isAmbassador,
    showAmbassadorTitle,
    isAuthenticated,
    isVerified,
    hasCertification,
    hasASubjectCertification,
    hasCompletedVolunteerTraining,
    hasSelectedAvailability,
    isAutoFlowUser,
    isQuizStudyMaterialUser,
    showDashboardRedesign,
    getUserPropsForAnalytics,
    showNationalPhoneNumbersOnly,
    banType,
    setUser,
    setHasSharedMilestone,
    clear,
    fetchUser,
    updateAvailability,
    updateTimezone,
    addToUser,
    addCertification,
  }
})
