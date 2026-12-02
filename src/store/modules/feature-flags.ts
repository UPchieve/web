import { POSTHOG_FEATURE_FLAGS } from '@/consts'
import FeatureFlagService from '@/services/FeatureFlagService'
export type FeatureFlagState = {
  toggleFlags: Record<POSTHOG_FEATURE_FLAGS, boolean>
  multivariantFlags: Record<POSTHOG_FEATURE_FLAGS, boolean | string>
  payloadFlags: Record<POSTHOG_FEATURE_FLAGS, any>
}

export default {
  namespaced: true,
  state: {
    toggleFlags: {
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
      // The following flags are for gating risky features, NOT features being
      // experimented/slowly rolled out.
      // They are never to be removed as part of a "launch".
      [POSTHOG_FEATURE_FLAGS.FORCE_SMS_VERIFICATION]: false,
      [POSTHOG_FEATURE_FLAGS.BLOCK_SESSION_IMAGE_UPLOAD]: false,
      [POSTHOG_FEATURE_FLAGS.BLOCK_SCREENSHARE]: false,
      [POSTHOG_FEATURE_FLAGS.BLOCK_AUDIO_CALL]: false,
      [POSTHOG_FEATURE_FLAGS.BLOCK_STUDENT_COACH_MODE]: false,
      [POSTHOG_FEATURE_FLAGS.VOLUNTEER_SHOW_ONLINE_STATUS_FAKE_DOOR]: false,
    },
    multivariantFlags: {
      [POSTHOG_FEATURE_FLAGS.SHOW_STUDENT_TO_VOLUNTEER_HOURS_PAGE]: 'control', // control | honor-society
      [POSTHOG_FEATURE_FLAGS.AI_TUTOR]: '', // stand-alone | stand-alone-in-session | stand-alone-in-session-handoff
      [POSTHOG_FEATURE_FLAGS.VOLUNTEER_SUBJECT_PRESENCE]: '', // tutor-count-shown | tutor-count-hidden
      [POSTHOG_FEATURE_FLAGS.VOLUNTEER_MILESTONE_SHARING_STUDY]: '', // completed-first-hour-of-tutoring | tutored-first-three-students
      [POSTHOG_FEATURE_FLAGS.SESSION_OFFERS_COACH]: '', // 'control' | 'test'
    },
    payloadFlags: {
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
    },
  },
  mutations: {
    updateFlags(state: FeatureFlagState) {
      for (const flag of Object.keys(state.toggleFlags)) {
        state.toggleFlags[flag as POSTHOG_FEATURE_FLAGS] =
          FeatureFlagService.isFeatureEnabled(flag) ??
          state.toggleFlags[flag as POSTHOG_FEATURE_FLAGS]
      }

      for (const flag of Object.keys(state.multivariantFlags)) {
        state.multivariantFlags[flag as POSTHOG_FEATURE_FLAGS] =
          FeatureFlagService.getFeatureFlag(flag) ??
          state.multivariantFlags[flag as POSTHOG_FEATURE_FLAGS]
      }

      for (const flag of Object.keys(state.payloadFlags)) {
        state.payloadFlags[flag as POSTHOG_FEATURE_FLAGS] =
          FeatureFlagService.getFeatureFlagPayload(flag) ??
          state.payloadFlags[flag as POSTHOG_FEATURE_FLAGS]
      }

      FeatureFlagService.configureFlagPolling()
    },
  },
  getters: {
    isPollingFlagsActive: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.POLL_FLAGS],
    downtimeBannerMessage: (state: FeatureFlagState) =>
      state.payloadFlags[POSTHOG_FEATURE_FLAGS.DOWNTIME_BANNER],
    subjectRequestRollout: (state: FeatureFlagState) =>
      state.payloadFlags[POSTHOG_FEATURE_FLAGS.SUBJECT_REQUEST_ROLLOUT] ?? [],
    quizRollout: (state: FeatureFlagState) =>
      state.payloadFlags[POSTHOG_FEATURE_FLAGS.QUIZ_ROLLOUT] ?? [],
    showDashboardRedesign: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.DASHBOARD_REDESIGN],
    isAutoStartCollegeSessionActive: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.AUTO_START_COLLEGE_SESSION],
    autoStartCollegeSessionTopic: (state: FeatureFlagState) =>
      state.payloadFlags[POSTHOG_FEATURE_FLAGS.AUTO_START_COLLEGE_SESSION],
    eligibilityEmail: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.ELIGIBILITY_EMAIL],
    useNewSignUpFlow: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.USE_NEW_SIGN_UP_FLOW],
    isBigFutureEmailFirstFlowActive: (state: FeatureFlagState) =>
      state.toggleFlags[
        POSTHOG_FEATURE_FLAGS.BIG_FUTURE_EMAIL_ELIGIBILITY_FLOW
      ],
    isTutorBotChatEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.TUTOR_BOT_CHAT],
    tutorBotChatType: (state: FeatureFlagState) =>
      state.payloadFlags[POSTHOG_FEATURE_FLAGS.TUTOR_BOT_CHAT],
    getUpdateSchoolConfig: (state: FeatureFlagState) =>
      state.payloadFlags[POSTHOG_FEATURE_FLAGS.UPDATE_SCHOOL_MODAL],
    aiTutor: (state: FeatureFlagState) =>
      state.multivariantFlags[POSTHOG_FEATURE_FLAGS.AI_TUTOR],
    videoModerationSampleInterval: (state: FeatureFlagState) =>
      state.payloadFlags[
        POSTHOG_FEATURE_FLAGS.VIDEO_MODERATION_SAMPLE_INTERVAL
      ],
    isImpactStudySurveyEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.IMPACT_STUDY_SURVEY],
    getImpactStudySurveyPayload: (state: FeatureFlagState) =>
      state.payloadFlags[POSTHOG_FEATURE_FLAGS.IMPACT_STUDY_SURVEY],
    volunteerFeedbackForStudentFlag: (state: FeatureFlagState) =>
      state.payloadFlags[POSTHOG_FEATURE_FLAGS.VOLUNTEER_FEEDBACK_FOR_STUDENT],
    isTeacherGuidanceExperimentActive: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.TEACHER_GUIDANCE_EXPERIMENT],
    isSecondaryEmailOnProfilePageEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.SECONDARY_EMAIL_ON_PROFILE_PAGE],
    volunteerSubjectPresenceVariant: (state: FeatureFlagState) =>
      state.multivariantFlags[POSTHOG_FEATURE_FLAGS.VOLUNTEER_SUBJECT_PRESENCE],
    studentToVolunteerHoursPageVariant: (state: FeatureFlagState) =>
      state.multivariantFlags[
        POSTHOG_FEATURE_FLAGS.SHOW_STUDENT_TO_VOLUNTEER_HOURS_PAGE
      ],
    isPendingMessagesEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.PENDING_MESSAGES],
    isStudentRequestSpecificVolunteerSessionsEnabled: (
      state: FeatureFlagState
    ) =>
      state.toggleFlags[
        POSTHOG_FEATURE_FLAGS.STUDENT_REQUEST_SPECIFIC_VOLUNTEER_SESSIONS
      ],
    getVolunteerMilestoneSharingStudyVariant: (state: FeatureFlagState) =>
      state.multivariantFlags[
        POSTHOG_FEATURE_FLAGS.VOLUNTEER_MILESTONE_SHARING_STUDY
      ],
    isIncentiveBannerEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.INCENTIVE_BANNER],
    getIncentiveBannerPayload: (state: FeatureFlagState) =>
      state.payloadFlags[POSTHOG_FEATURE_FLAGS.INCENTIVE_BANNER],
    isDisableStudentSignupsEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.DISABLE_STUDENT_CREATION],
    isVerifyHoursButtonEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.VERIFY_HOURS_BUTTON],
    isDisableStudentsJoinSlackCommunityEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[
        POSTHOG_FEATURE_FLAGS.DISABLE_STUDENTS_JOIN_SLACK_COMMUNITY
      ],
    isDisabledSlackButtonForUnapprovedVolunteersEnabled: (
      state: FeatureFlagState
    ) =>
      state.toggleFlags[
        POSTHOG_FEATURE_FLAGS.DISABLE_SLACK_BUTTON_FOR_UNAPPROVED_VOLUNTEERS
      ],
    isSessionSummaryEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.GET_SESSION_SUMMARY],
    isNTHSApplicationPageEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.NTHS_APPLICATION_PAGE],
    nthsApplicationsCloseAt: (state: FeatureFlagState) =>
      state.payloadFlags[POSTHOG_FEATURE_FLAGS.NTHS_APPLICATION_PAGE]?.closesAt,
    shouldShowStudentToVolunteerHoursPage: (state: FeatureFlagState) =>
      state.toggleFlags[
        POSTHOG_FEATURE_FLAGS.SHOW_STUDENT_TO_VOLUNTEER_HOURS_PAGE
      ],
    isUpbotSessionEditorContextEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.UPBOT_SESSION_EDITOR_CONTEXT],
    isCombinedOnboardingChecklistEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.COMBINED_ONBOARDING_CHECKLIST],
    getStudentPostSessionSurveyNameVariant: (state: FeatureFlagState) =>
      state.payloadFlags[
        POSTHOG_FEATURE_FLAGS.STUDENT_POST_SESSION_SURVEY_VARIANT
      ],
    isS2VThemingEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.S2V_THEMING],
    isVolunteerRelevantExperienceFakeDoorEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[
        POSTHOG_FEATURE_FLAGS.VOLUNTEER_RELEVANT_EXPERIENCE_FAKE_DOOR
      ],
    volunteerRelevantExperienceFakeDoorPayload: (state: FeatureFlagState) =>
      state.payloadFlags[
        POSTHOG_FEATURE_FLAGS.VOLUNTEER_RELEVANT_EXPERIENCE_FAKE_DOOR
      ],
    isAsyncEssayReviewEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.ASYNC_ESSAY_REVIEW],
    isVolunteerAsyncEssayReviewEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.VOLUNTEER_ASYNC_ESSAY_REVIEW],
    isAsyncEssayReviewEmailNotificationsEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[
        POSTHOG_FEATURE_FLAGS.VOLUNTEER_ASYNC_ESSAY_REVIEW_EMAIL_NOTIFICATIONS
      ],
    isShowInfoOptInEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[
        POSTHOG_FEATURE_FLAGS.SHOW_VOLUNTEER_OPT_IN_TO_SHARE_INFO
      ],
    isVolunteerShowOnlineStatusFakeDoorEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[
        POSTHOG_FEATURE_FLAGS.VOLUNTEER_SHOW_ONLINE_STATUS_FAKE_DOOR
      ],
    isDirectMessagesEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.DIRECT_MESSAGES],
    isShowCoachStatusEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.SHOW_COACH_STATUS],
    isMessagesForCoachesEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.TURN_MESSAGES_ON_FOR_COACHES],
    // Risky features gates.
    isForceSmsVerificationEnabled: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.FORCE_SMS_VERIFICATION],
    blockSessionImageUpload: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.BLOCK_SESSION_IMAGE_UPLOAD],
    blockScreenshare: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.BLOCK_SCREENSHARE],
    blockAudioCall: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.BLOCK_AUDIO_CALL],
    isStudentCoachModeBlocked: (state: FeatureFlagState) =>
      state.toggleFlags[POSTHOG_FEATURE_FLAGS.BLOCK_STUDENT_COACH_MODE],
    americaCountsAutoJoinDelayPayload: (state: FeatureFlagState) =>
      state.payloadFlags[POSTHOG_FEATURE_FLAGS.AMERICA_COUNTS_AUTO_JOIN_DELAY],
    isSessionOffersEnabledForCoach: (state: FeatureFlagState) =>
      state.multivariantFlags[POSTHOG_FEATURE_FLAGS.SESSION_OFFERS_COACH] ===
      'test',
  },
}
