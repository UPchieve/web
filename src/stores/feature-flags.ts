import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'
import FeatureFlagService from '@/services/FeatureFlagService'

// Typed over every flag, so getters aren't `| undefined`.
type FlagMap<T> = Record<POSTHOG_FEATURE_FLAGS, T>

type UpdateSchoolModalPayload = {
  id: string
  startDate: string
  endDate: string
  studentAcctCreationThreshold: string
}

type ImpactStudySurveyPayload = {
  campaignId?: string
  surveyId?: string
  maxViewCount?: number
  rewardAmount?: number
  launchedAt?: string
}

type VolunteerFeedbackForStudentPayload = {
  heading: string
  question: string
  subtext: string
}

// Payload JSON for each flag that has one. PostHog does not validate shapes.
type FlagPayloads = {
  [POSTHOG_FEATURE_FLAGS.DOWNTIME_BANNER]: string
  [POSTHOG_FEATURE_FLAGS.AUTO_START_COLLEGE_SESSION]: string
  [POSTHOG_FEATURE_FLAGS.SUBJECT_REQUEST_ROLLOUT]: string[]
  [POSTHOG_FEATURE_FLAGS.QUIZ_ROLLOUT]: string[]
  [POSTHOG_FEATURE_FLAGS.TUTOR_BOT_CHAT]: { type: string }
  [POSTHOG_FEATURE_FLAGS.VIDEO_MODERATION_SAMPLE_INTERVAL]: number
  [POSTHOG_FEATURE_FLAGS.UPDATE_SCHOOL_MODAL]: UpdateSchoolModalPayload | null
  [POSTHOG_FEATURE_FLAGS.IMPACT_STUDY_SURVEY]: ImpactStudySurveyPayload
  [POSTHOG_FEATURE_FLAGS.INCENTIVE_BANNER]: string | null
  [POSTHOG_FEATURE_FLAGS.VOLUNTEER_FEEDBACK_FOR_STUDENT]: VolunteerFeedbackForStudentPayload | null
  [POSTHOG_FEATURE_FLAGS.STUDENT_POST_SESSION_SURVEY_VARIANT]: string | null
  [POSTHOG_FEATURE_FLAGS.VOLUNTEER_RELEVANT_EXPERIENCE_FAKE_DOOR]: {
    surveyUrl?: string
  }
  [POSTHOG_FEATURE_FLAGS.NTHS_APPLICATION_PAGE]: { closesAt?: string }
  [POSTHOG_FEATURE_FLAGS.AMERICA_COUNTS_AUTO_JOIN_DELAY]: number | string | null
}

export const useFeatureFlagsStore = defineStore('featureFlags', () => {
  const toggleFlags = ref({
    [POSTHOG_FEATURE_FLAGS.POLL_FLAGS]: false,
    [POSTHOG_FEATURE_FLAGS.DASHBOARD_REDESIGN]: false,
    [POSTHOG_FEATURE_FLAGS.AUTO_START_COLLEGE_SESSION]: false,
    [POSTHOG_FEATURE_FLAGS.ELIGIBILITY_EMAIL]: false,
    [POSTHOG_FEATURE_FLAGS.USE_NEW_SIGN_UP_FLOW]: false,
    [POSTHOG_FEATURE_FLAGS.BIG_FUTURE_EMAIL_ELIGIBILITY_FLOW]: false,
    [POSTHOG_FEATURE_FLAGS.TUTOR_BOT_CHAT]: false,
    [POSTHOG_FEATURE_FLAGS.IMPACT_STUDY_SURVEY]: false,
    [POSTHOG_FEATURE_FLAGS.TEACHER_GUIDANCE_EXPERIMENT]: false,
    [POSTHOG_FEATURE_FLAGS.SECONDARY_EMAIL_ON_PROFILE_PAGE]: false,
    [POSTHOG_FEATURE_FLAGS.PENDING_MESSAGES]: false,
    [POSTHOG_FEATURE_FLAGS.STUDENT_REQUEST_SPECIFIC_VOLUNTEER_SESSIONS]: false,
    [POSTHOG_FEATURE_FLAGS.INCENTIVE_BANNER]: false,
    [POSTHOG_FEATURE_FLAGS.DISABLE_STUDENT_CREATION]: false,
    [POSTHOG_FEATURE_FLAGS.PRESENTATION_SCHEDULE_SHIFTS]: false,
    [POSTHOG_FEATURE_FLAGS.VERIFY_HOURS_BUTTON]: false,
    [POSTHOG_FEATURE_FLAGS.DISABLE_STUDENTS_JOIN_SLACK_COMMUNITY]: false,
    [POSTHOG_FEATURE_FLAGS.DISABLE_SLACK_BUTTON_FOR_UNAPPROVED_VOLUNTEERS]: false,
    [POSTHOG_FEATURE_FLAGS.USER_IS_APPROVED_NTHS_PRESIDENT]: false,
    [POSTHOG_FEATURE_FLAGS.GET_SESSION_SUMMARY]: false,
    [POSTHOG_FEATURE_FLAGS.NTHS_APPLICATION_PAGE]: false,
    [POSTHOG_FEATURE_FLAGS.UPBOT_SESSION_EDITOR_CONTEXT]: false,
    [POSTHOG_FEATURE_FLAGS.COMBINED_ONBOARDING_CHECKLIST]: false,
    [POSTHOG_FEATURE_FLAGS.SHOW_STUDENT_TO_VOLUNTEER_HOURS_PAGE]: false,
    [POSTHOG_FEATURE_FLAGS.S2V_THEMING]: false,
    [POSTHOG_FEATURE_FLAGS.ASYNC_ESSAY_REVIEW]: false,
    [POSTHOG_FEATURE_FLAGS.VOLUNTEER_ASYNC_ESSAY_REVIEW]: false,
    [POSTHOG_FEATURE_FLAGS.VOLUNTEER_ASYNC_ESSAY_REVIEW_EMAIL_NOTIFICATIONS]: false,
    [POSTHOG_FEATURE_FLAGS.SHOW_VOLUNTEER_OPT_IN_TO_SHARE_INFO]: false,
    [POSTHOG_FEATURE_FLAGS.VOLUNTEER_RELEVANT_EXPERIENCE_FAKE_DOOR]: false,
    [POSTHOG_FEATURE_FLAGS.DIRECT_MESSAGES]: false,
    [POSTHOG_FEATURE_FLAGS.SHOW_COACH_STATUS]: false,
    [POSTHOG_FEATURE_FLAGS.TURN_MESSAGES_ON_FOR_COACHES]: false,
    [POSTHOG_FEATURE_FLAGS.VOLUNTEERS_SHARE_ONLINE_STATUS]: false,
    [POSTHOG_FEATURE_FLAGS.MY_COACHES_PRODUCT_TOUR]: false,
    [POSTHOG_FEATURE_FLAGS.STUDENT_DASHBOARD_REREQUEST_COACH]: false,
    // The following flags are for gating risky features, NOT features being
    // experimented/slowly rolled out.
    // They are never to be removed as part of a "launch".
    [POSTHOG_FEATURE_FLAGS.FORCE_SMS_VERIFICATION]: false,
    [POSTHOG_FEATURE_FLAGS.BLOCK_SESSION_IMAGE_UPLOAD]: false,
    [POSTHOG_FEATURE_FLAGS.BLOCK_SCREENSHARE]: false,
    [POSTHOG_FEATURE_FLAGS.BLOCK_AUDIO_CALL]: false,
    [POSTHOG_FEATURE_FLAGS.BLOCK_STUDENT_COACH_MODE]: false,
    [POSTHOG_FEATURE_FLAGS.VOLUNTEER_SHOW_ONLINE_STATUS_FAKE_DOOR]: false,
  } as FlagMap<boolean>)
  const multivariantFlags = ref({
    [POSTHOG_FEATURE_FLAGS.SHOW_STUDENT_TO_VOLUNTEER_HOURS_PAGE]: 'control', // control | honor-society
    [POSTHOG_FEATURE_FLAGS.AI_TUTOR]: '', // stand-alone | stand-alone-in-session | stand-alone-in-session-handoff
    [POSTHOG_FEATURE_FLAGS.VOLUNTEER_SUBJECT_PRESENCE]: '', // tutor-count-shown | tutor-count-hidden
    [POSTHOG_FEATURE_FLAGS.VOLUNTEER_MILESTONE_SHARING_STUDY]: '', // completed-first-hour-of-tutoring | tutored-first-three-students
    [POSTHOG_FEATURE_FLAGS.SESSION_OFFERS_COACH]: '', // 'control' | 'test'
  } as FlagMap<boolean | string>)
  const payloadFlags = ref<FlagPayloads>({
    [POSTHOG_FEATURE_FLAGS.DOWNTIME_BANNER]: '',
    [POSTHOG_FEATURE_FLAGS.AUTO_START_COLLEGE_SESSION]: '',
    [POSTHOG_FEATURE_FLAGS.SUBJECT_REQUEST_ROLLOUT]: [],
    [POSTHOG_FEATURE_FLAGS.QUIZ_ROLLOUT]: [],
    [POSTHOG_FEATURE_FLAGS.TUTOR_BOT_CHAT]: { type: 'unified' },
    [POSTHOG_FEATURE_FLAGS.VIDEO_MODERATION_SAMPLE_INTERVAL]: 2000,
    [POSTHOG_FEATURE_FLAGS.UPDATE_SCHOOL_MODAL]: null,
    [POSTHOG_FEATURE_FLAGS.IMPACT_STUDY_SURVEY]: {},
    [POSTHOG_FEATURE_FLAGS.INCENTIVE_BANNER]: null,
    [POSTHOG_FEATURE_FLAGS.VOLUNTEER_FEEDBACK_FOR_STUDENT]: null,
    [POSTHOG_FEATURE_FLAGS.STUDENT_POST_SESSION_SURVEY_VARIANT]: null,
    [POSTHOG_FEATURE_FLAGS.VOLUNTEER_RELEVANT_EXPERIENCE_FAKE_DOOR]: {},
    [POSTHOG_FEATURE_FLAGS.NTHS_APPLICATION_PAGE]: {},
    [POSTHOG_FEATURE_FLAGS.AMERICA_COUNTS_AUTO_JOIN_DELAY]: 1000 * 60 * 3,
  })

  function updateFlags() {
    for (const flag of Object.keys(
      toggleFlags.value
    ) as POSTHOG_FEATURE_FLAGS[]) {
      toggleFlags.value[flag] =
        FeatureFlagService.isFeatureEnabled(flag) ?? toggleFlags.value[flag]
    }

    for (const flag of Object.keys(
      multivariantFlags.value
    ) as POSTHOG_FEATURE_FLAGS[]) {
      multivariantFlags.value[flag] =
        FeatureFlagService.getFeatureFlag(flag) ?? multivariantFlags.value[flag]
    }

    const payloads = payloadFlags.value as Record<string, unknown>
    for (const flag of Object.keys(payloads)) {
      payloads[flag] =
        FeatureFlagService.getFeatureFlagPayload(flag) ?? payloads[flag]
    }

    FeatureFlagService.configureFlagPolling()
  }

  const isPollingFlagsActive = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.POLL_FLAGS]
  )
  const downtimeBannerMessage = computed(
    () => payloadFlags.value[POSTHOG_FEATURE_FLAGS.DOWNTIME_BANNER]
  )
  const subjectRequestRollout = computed(
    () =>
      payloadFlags.value[POSTHOG_FEATURE_FLAGS.SUBJECT_REQUEST_ROLLOUT] ?? []
  )
  const quizRollout = computed(
    () => payloadFlags.value[POSTHOG_FEATURE_FLAGS.QUIZ_ROLLOUT] ?? []
  )
  const showDashboardRedesign = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.DASHBOARD_REDESIGN]
  )
  const isAutoStartCollegeSessionActive = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.AUTO_START_COLLEGE_SESSION]
  )
  const autoStartCollegeSessionTopic = computed(
    () => payloadFlags.value[POSTHOG_FEATURE_FLAGS.AUTO_START_COLLEGE_SESSION]
  )
  const eligibilityEmail = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.ELIGIBILITY_EMAIL]
  )
  const useNewSignUpFlow = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.USE_NEW_SIGN_UP_FLOW]
  )
  const isBigFutureEmailFirstFlowActive = computed(
    () =>
      toggleFlags.value[POSTHOG_FEATURE_FLAGS.BIG_FUTURE_EMAIL_ELIGIBILITY_FLOW]
  )
  const isTutorBotChatEnabled = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.TUTOR_BOT_CHAT]
  )
  const tutorBotChatType = computed(
    () => payloadFlags.value[POSTHOG_FEATURE_FLAGS.TUTOR_BOT_CHAT]
  )
  const getUpdateSchoolConfig = computed(
    () => payloadFlags.value[POSTHOG_FEATURE_FLAGS.UPDATE_SCHOOL_MODAL]
  )
  const aiTutor = computed(
    () => multivariantFlags.value[POSTHOG_FEATURE_FLAGS.AI_TUTOR]
  )
  const videoModerationSampleInterval = computed(
    () =>
      payloadFlags.value[POSTHOG_FEATURE_FLAGS.VIDEO_MODERATION_SAMPLE_INTERVAL]
  )
  const isImpactStudySurveyEnabled = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.IMPACT_STUDY_SURVEY]
  )
  const getImpactStudySurveyPayload = computed(
    () => payloadFlags.value[POSTHOG_FEATURE_FLAGS.IMPACT_STUDY_SURVEY]
  )
  const volunteerFeedbackForStudentFlag = computed(
    () =>
      payloadFlags.value[POSTHOG_FEATURE_FLAGS.VOLUNTEER_FEEDBACK_FOR_STUDENT]
  )
  const isTeacherGuidanceExperimentActive = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.TEACHER_GUIDANCE_EXPERIMENT]
  )
  const isSecondaryEmailOnProfilePageEnabled = computed(
    () =>
      toggleFlags.value[POSTHOG_FEATURE_FLAGS.SECONDARY_EMAIL_ON_PROFILE_PAGE]
  )
  const volunteerSubjectPresenceVariant = computed(
    () =>
      multivariantFlags.value[POSTHOG_FEATURE_FLAGS.VOLUNTEER_SUBJECT_PRESENCE]
  )
  const studentToVolunteerHoursPageVariant = computed(
    () =>
      multivariantFlags.value[
        POSTHOG_FEATURE_FLAGS.SHOW_STUDENT_TO_VOLUNTEER_HOURS_PAGE
      ]
  )
  const isPendingMessagesEnabled = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.PENDING_MESSAGES]
  )
  const isStudentRequestSpecificVolunteerSessionsEnabled = computed(
    () =>
      toggleFlags.value[
        POSTHOG_FEATURE_FLAGS.STUDENT_REQUEST_SPECIFIC_VOLUNTEER_SESSIONS
      ]
  )
  const getVolunteerMilestoneSharingStudyVariant = computed(
    () =>
      multivariantFlags.value[
        POSTHOG_FEATURE_FLAGS.VOLUNTEER_MILESTONE_SHARING_STUDY
      ]
  )
  const isIncentiveBannerEnabled = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.INCENTIVE_BANNER]
  )
  const getIncentiveBannerPayload = computed(
    () => payloadFlags.value[POSTHOG_FEATURE_FLAGS.INCENTIVE_BANNER]
  )
  const isDisableStudentSignupsEnabled = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.DISABLE_STUDENT_CREATION]
  )
  const isVerifyHoursButtonEnabled = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.VERIFY_HOURS_BUTTON]
  )
  const isDisableStudentsJoinSlackCommunityEnabled = computed(
    () =>
      toggleFlags.value[
        POSTHOG_FEATURE_FLAGS.DISABLE_STUDENTS_JOIN_SLACK_COMMUNITY
      ]
  )
  const isDisabledSlackButtonForUnapprovedVolunteersEnabled = computed(
    () =>
      toggleFlags.value[
        POSTHOG_FEATURE_FLAGS.DISABLE_SLACK_BUTTON_FOR_UNAPPROVED_VOLUNTEERS
      ]
  )
  const isSessionSummaryEnabled = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.GET_SESSION_SUMMARY]
  )
  const isNTHSApplicationPageEnabled = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.NTHS_APPLICATION_PAGE]
  )
  const nthsApplicationsCloseAt = computed(
    () =>
      payloadFlags.value[POSTHOG_FEATURE_FLAGS.NTHS_APPLICATION_PAGE]?.closesAt
  )
  const shouldShowStudentToVolunteerHoursPage = computed(
    () =>
      toggleFlags.value[
        POSTHOG_FEATURE_FLAGS.SHOW_STUDENT_TO_VOLUNTEER_HOURS_PAGE
      ]
  )
  const isUpbotSessionEditorContextEnabled = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.UPBOT_SESSION_EDITOR_CONTEXT]
  )
  const isCombinedOnboardingChecklistEnabled = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.COMBINED_ONBOARDING_CHECKLIST]
  )
  const getStudentPostSessionSurveyNameVariant = computed(
    () =>
      payloadFlags.value[
        POSTHOG_FEATURE_FLAGS.STUDENT_POST_SESSION_SURVEY_VARIANT
      ]
  )
  const isS2VThemingEnabled = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.S2V_THEMING]
  )
  const isVolunteerRelevantExperienceFakeDoorEnabled = computed(
    () =>
      toggleFlags.value[
        POSTHOG_FEATURE_FLAGS.VOLUNTEER_RELEVANT_EXPERIENCE_FAKE_DOOR
      ]
  )
  const volunteerRelevantExperienceFakeDoorPayload = computed(
    () =>
      payloadFlags.value[
        POSTHOG_FEATURE_FLAGS.VOLUNTEER_RELEVANT_EXPERIENCE_FAKE_DOOR
      ]
  )
  const isAsyncEssayReviewEnabled = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.ASYNC_ESSAY_REVIEW]
  )
  const isVolunteerAsyncEssayReviewEnabled = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.VOLUNTEER_ASYNC_ESSAY_REVIEW]
  )
  const isAsyncEssayReviewEmailNotificationsEnabled = computed(
    () =>
      toggleFlags.value[
        POSTHOG_FEATURE_FLAGS.VOLUNTEER_ASYNC_ESSAY_REVIEW_EMAIL_NOTIFICATIONS
      ]
  )
  const isShowInfoOptInEnabled = computed(
    () =>
      toggleFlags.value[
        POSTHOG_FEATURE_FLAGS.SHOW_VOLUNTEER_OPT_IN_TO_SHARE_INFO
      ]
  )
  const isVolunteerShowOnlineStatusFakeDoorEnabled = computed(
    () =>
      toggleFlags.value[
        POSTHOG_FEATURE_FLAGS.VOLUNTEER_SHOW_ONLINE_STATUS_FAKE_DOOR
      ]
  )
  const isDirectMessagesEnabled = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.DIRECT_MESSAGES]
  )
  const isShowCoachStatusEnabled = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.SHOW_COACH_STATUS]
  )
  const isMessagesForCoachesEnabled = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.TURN_MESSAGES_ON_FOR_COACHES]
  )
  const isVolunteersShareOnlineStatusEnabled = computed(
    () =>
      toggleFlags.value[POSTHOG_FEATURE_FLAGS.VOLUNTEERS_SHARE_ONLINE_STATUS]
  )
  const isMyCoachesProductTourEnabled = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.MY_COACHES_PRODUCT_TOUR]
  )
  // Risky features gates.
  const isForceSmsVerificationEnabled = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.FORCE_SMS_VERIFICATION]
  )
  const blockSessionImageUpload = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.BLOCK_SESSION_IMAGE_UPLOAD]
  )
  const blockScreenshare = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.BLOCK_SCREENSHARE]
  )
  const blockAudioCall = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.BLOCK_AUDIO_CALL]
  )
  const isStudentCoachModeBlocked = computed(
    () => toggleFlags.value[POSTHOG_FEATURE_FLAGS.BLOCK_STUDENT_COACH_MODE]
  )
  const americaCountsAutoJoinDelayPayload = computed(
    () =>
      payloadFlags.value[POSTHOG_FEATURE_FLAGS.AMERICA_COUNTS_AUTO_JOIN_DELAY]
  )
  const isSessionOffersEnabledForCoach = computed(
    () =>
      multivariantFlags.value[POSTHOG_FEATURE_FLAGS.SESSION_OFFERS_COACH] ===
      'test'
  )
  const isStudentDashboardRerequestCoachEnabled = computed(
    () =>
      toggleFlags.value[POSTHOG_FEATURE_FLAGS.STUDENT_DASHBOARD_REREQUEST_COACH]
  )

  return {
    toggleFlags,
    multivariantFlags,
    payloadFlags,
    updateFlags,
    isPollingFlagsActive,
    downtimeBannerMessage,
    subjectRequestRollout,
    quizRollout,
    showDashboardRedesign,
    isAutoStartCollegeSessionActive,
    autoStartCollegeSessionTopic,
    eligibilityEmail,
    useNewSignUpFlow,
    isBigFutureEmailFirstFlowActive,
    isTutorBotChatEnabled,
    tutorBotChatType,
    getUpdateSchoolConfig,
    aiTutor,
    videoModerationSampleInterval,
    isImpactStudySurveyEnabled,
    getImpactStudySurveyPayload,
    volunteerFeedbackForStudentFlag,
    isTeacherGuidanceExperimentActive,
    isSecondaryEmailOnProfilePageEnabled,
    volunteerSubjectPresenceVariant,
    studentToVolunteerHoursPageVariant,
    isPendingMessagesEnabled,
    isStudentRequestSpecificVolunteerSessionsEnabled,
    getVolunteerMilestoneSharingStudyVariant,
    isIncentiveBannerEnabled,
    getIncentiveBannerPayload,
    isDisableStudentSignupsEnabled,
    isVerifyHoursButtonEnabled,
    isDisableStudentsJoinSlackCommunityEnabled,
    isDisabledSlackButtonForUnapprovedVolunteersEnabled,
    isSessionSummaryEnabled,
    isNTHSApplicationPageEnabled,
    nthsApplicationsCloseAt,
    shouldShowStudentToVolunteerHoursPage,
    isUpbotSessionEditorContextEnabled,
    isCombinedOnboardingChecklistEnabled,
    getStudentPostSessionSurveyNameVariant,
    isS2VThemingEnabled,
    isVolunteerRelevantExperienceFakeDoorEnabled,
    volunteerRelevantExperienceFakeDoorPayload,
    isAsyncEssayReviewEnabled,
    isVolunteerAsyncEssayReviewEnabled,
    isAsyncEssayReviewEmailNotificationsEnabled,
    isShowInfoOptInEnabled,
    isVolunteerShowOnlineStatusFakeDoorEnabled,
    isDirectMessagesEnabled,
    isShowCoachStatusEnabled,
    isMessagesForCoachesEnabled,
    isVolunteersShareOnlineStatusEnabled,
    isMyCoachesProductTourEnabled,
    isForceSmsVerificationEnabled,
    blockSessionImageUpload,
    blockScreenshare,
    blockAudioCall,
    isStudentCoachModeBlocked,
    americaCountsAutoJoinDelayPayload,
    isSessionOffersEnabledForCoach,
    isStudentDashboardRerequestCoachEnabled,
  }
})
