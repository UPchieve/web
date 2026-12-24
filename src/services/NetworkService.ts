import config from '@/config'
import axios from 'axios'
import type { AxiosRequestConfig } from 'axios'
import type { ImpactStudyCampaign } from '@/types'
import type {
  AvailabilitySharingDecision,
  AvailabilitySharingPreference,
  WaitTimeHeatMapResponse,
} from '@/types/availability'
import type { UserBanType } from '@/types/users'
import type { ModerateMessageResponse } from '@upchieve/api-contracts/moderate'
import type {
  IsValidSubjectResponse,
  SubjectsResponse,
  TopicsResponse,
  TrainingResponse,
} from '@upchieve/api-contracts/subjects'
import type { UserRewardResponse } from '@upchieve/api-contracts/rewards'
import type { SaveCalendarResponse } from '@upchieve/api-contracts/calendar'
import type { SendReferralLinkResponse } from '@upchieve/api-contracts/referral'
import type { ConfirmVerificationResponse } from '@upchieve/api-contracts/verify'
import type {
  AggregateAvailabitiesResponse,
  GetQueueStatusResponse,
  JoinQueueResultPublic,
  LastHoursUpdatedResponse,
  PastStudentsResponse,
  VolunteerPresenceResponse,
  VolunteersToReviewResponse,
} from '@upchieve/api-contracts/volunteers'
import type {
  CheckEligibilityPublic,
  IneligibleStudentsResponse,
  IsEligibleResponse,
  SchoolSearchResponse,
  StudentSignupSourceResponse,
  ZipCodeResponse,
} from '@upchieve/api-contracts/eligibility'
import type { ActivePartnerOrgsResponse } from '@/contracts/partner-orgs'
import type {
  ImpactStudyEnrollmentResponse,
  ShareInfoModalDismissedResponse,
  UserProductFlagsResponse,
} from '@upchieve/api-contracts/product-flags'
import type {
  NTHSAcceptanceReason,
  NTHSActionName,
  NTHSGroupAction,
  NTHSMemberUpdate,
  NTHSRenewalAcceptResponse,
  NTHSRenewalCommitments,
  NTHSTitle,
  Role,
} from './NTHSGroupService'
import type {
  NTHSChapterImpactResponse,
  NTHSChapterRosterResponse,
  NTHSCreateActionResponse,
  NTHSGroupPublicResponse,
  NTHSGroupsResponse,
  NTHSHomeContent,
  NTHSNewGroupResponse,
  NTHSResources,
  NTHSSchoolAffiliationResponse,
} from '@upchieve/api-contracts/nths-groups'
import type {
  NTHSApplicationEligibilityResponse,
  NTHSCandidateApplicationResponse,
} from '@upchieve/api-contracts/nths-application'
import type { NTHSUnlistedSchool } from './NTHSApplicationService'
import type {
  CalendarRosterPeriod,
  RosterRangeBounds,
} from './NTHSRosterService'
import type { AdvisorInfo } from '@/components/NTHS/SchoolAffiliation/school-affiliation-machine'
import type {
  CheckIn,
  CheckInToQueueResponse,
  SessionMeetingResponse,
  SessionTranslationsResponse,
} from '@/types/sessions'
import type {
  AdminSessionViewResponse,
  CurrentSessionLookupResponse,
  CurrentSessionResponse,
  FilteredSessionsResponse,
  FirstSessionDateResponse,
  LatestSessionLookupResponse,
  PublicSessionResponse,
  ReportMessageResponse,
  SessionDetailResponse,
  SessionHistoryResponse,
  SessionHistoryTotalResponse,
  SessionImageUploadResponse,
  SessionNotificationsResponse,
  SessionRecapEligibilityResponse,
  SessionRecapResponse,
  SessionReviewResponse,
  StartRecordingResponse,
  StartTranscriptionResponse,
  UnreadDmsResponse,
} from '@upchieve/api-contracts/sessions'
import type { TeacherAccountFormData } from '@/services/SignUpService/TeacherSignUpService'
import type { VolunteerAccountFormData } from '@/services/SignUpService/VolunteerSignUpService'
import type {
  VERIFICATION_METHOD,
  VERIFICATION_TYPE,
  volunteerReportReasonOptions,
  studentReportReasonOptions,
} from '@/consts'
import { toQueryString, type QueryParamValue } from '@/utils/to-query-string'
import type {
  AnswerMap,
  QuestionsResponse,
  QuizScoreResponse,
  ReviewMaterialPublic,
  TrainingCourseResponse,
  UserTrainingCourseProgressUpdatePublic,
} from '@upchieve/api-contracts/training'
import type { UpchieveTrainingCourseKeyEnum } from '@/views/TrainingCourseView/types'
import type { Availability } from '@/types/availability'
import type {
  LegacyUserResponse,
  ReferencePublic,
  SessionUserRole,
  SwitchActiveRoleResponse,
  UserForAdminDetailWithRoleContextPublic,
  UserIdByEmailResponse,
  UsersForAdminResponse,
  VolunteerPhotoUploadResponse,
} from '@/types/users'
import type { SurveySubmissionPayload } from '@/services/SurveyService'
import type {
  GetSimpleSurveyResponse,
  PostsessionSurveyResponsePublic,
  SurveyDefinitionResponse,
  SurveyQueryResponsePublic,
  VolunteerContextResponsePublic,
} from '@upchieve/api-contracts/surveys'
import type { CheckMessageRequest } from '@/services/ModerationService'
import type { InputName } from '@/services/SignUpService/StudentSignUpService'
import type { DateString, Uuid } from '@/types/shared'
import type {
  ConversationPayload,
  TutorBotAddMessageResponsePublic,
  TutorBotNewConversationPublic,
  TutorBotTranscriptPublic,
} from '@upchieve/api-contracts/tutor-bot'
import type { TutorBotAddMessagePayload } from '@/types/bot-conversations'
import type {
  ActiveStudentClassesResponse,
  RemovedStudentFromClassResponse,
  StudentsInTeacherClassResponse,
  TeacherClassResponse,
  TeacherClassWithStudentsResponse,
  UpdateTeacherClassResponse,
} from '@/types/teachers'
import type {
  AssignmentDocumentsResponse,
  AssignmentResponse,
  StudentAssignmentCompletionResponse,
  StudentAssignmentResponse,
  StudentAssignmentsResponse,
} from '@upchieve/api-contracts/assignments'
import type {
  TeacherAssignmentsResponse,
  TeacherCreateAssignmentsResponse,
  TeacherUpsertAssignmentResponse,
} from '@/types/assignments'
import type {
  DirectMessagesResponse,
  GetOrCreateConversationRequest,
  GetOrCreateConversationResponse,
  UnreadDirectMessagesResponse,
  ReportDirectMessagePayload,
  ReportDirectMessageResponse,
  DirectMessageReview,
  DirectMessageReviewSummary,
  DirectMessageReviewHistory,
} from '@/types/direct-messages'
import type {
  ProgressReportOverviewSubjectStatPublic,
  ProgressReportPublic,
  ProgressReportSessionPaginateResponse,
  ProgressReportSummaryPublic,
} from '@upchieve/api-contracts/progress-reports'
import type {
  IsFavoriteVolunteerResponse,
  PastVolunteersResponse,
  RemainingFavoriteAmountResponse,
} from '@/types/students'
import type {
  AsyncReviewSubject,
  EssayReviewStatus,
  EssayReviewSubmission,
  EssayReviewSubmissionForVolunteer,
} from '@/types/essay-review'
import type {
  AdminSchoolResponse,
  AdminSchoolsResponse,
  PartnerSchool,
} from '@/types/schools'
import type {
  CleverRosterResponse,
  RosterStudentsResponse,
} from '@/types/roster'
import type {
  FeatureFlagResponse,
  NTHSInviteCodeResponse,
  NTHSJoinGroupResponse,
  StudentClassResponse,
  ContactSubmissionResponse,
} from '@upchieve/api-contracts/api-public'
import type {
  SessionReportResponse,
  TelecomReportResponse,
  UsageReportResponse,
} from '@upchieve/api-contracts/reports'
import type {
  LoginResponse,
  LogoutResponse,
  AuthStatusResponse,
  CheckCredentialResponse,
  NewUserResponse,
  NewVolunteerResponse,
  PendingSsoLinkResponse,
  ResetPasswordResponse,
  SponsorOrgsResponse,
  StudentPartnerOrgManuallyApprovedResponse,
  StudentPartnerOrgsResponse,
  VolunteerPartnerOrgResponse,
  VolunteerPartnerOrgsResponse,
} from '@upchieve/api-contracts/auth'
import type { UserByReferralCodeResponse } from '@upchieve/api-contracts/users'
import type { AuthPayload } from '@/contracts/auth'
import type {
  NTHSChecklistResponse,
  UpdateNTHSChecklistItemProgressRequest,
  UpdateNTHSChecklistItemProgressResponse,
} from '@upchieve/api-contracts/nths-checklist'

const AUTH_ROOT = `${config.serverRoot}/auth`
const API_ROOT = `${config.serverRoot}/api`
const API_PUBLIC_ROOT = `${config.serverRoot}/api-public`
const ADMIN_ROOT = `${API_ROOT}/admin`
const ELIGIBILITY_API_ROOT = `${config.serverRoot}/api-public/eligibility`
const CONTACT_API_ROOT = `${config.serverRoot}/api-public/contact`
const REFERENCE_API_ROOT = `${config.serverRoot}/api-public/reference`
const REFERRAL_API_ROOT = `${config.serverRoot}/api-public/referral`
const VERSION_ROOT = config.appRoot

// TODO: Rename. Calling this `NetworkError` is misleading because it's
// not just network errors that it might be wrapping.
export class NetworkError extends Error {
  status?: number
  serverMessage?: string
  clientMessage?: string
  clientTitle?: string
  code?: string
  responseData?: unknown

  constructor(
    message: string,
    {
      status,
      serverMessage,
      clientMessage,
      clientTitle,
      code,
      responseData,
    }: {
      status?: number
      serverMessage?: string
      clientMessage?: string
      clientTitle?: string
      code?: string
      responseData?: unknown
    } = {}
  ) {
    super(message)
    this.name = 'NetworkError'
    this.status = status
    this.serverMessage = serverMessage
    this.clientMessage = clientMessage
    this.clientTitle = clientTitle
    this.code = code
    // Non-enumerable so JSON.stringify(err) omits the server body.
    Object.defineProperty(this, 'responseData', {
      value: responseData,
      enumerable: false,
      writable: true,
      configurable: true,
    })
  }
}

export class RecaptchaError extends Error {
  constructor(cause: unknown) {
    super('Failed: Please try again.', { cause })
    this.name = 'RecaptchaError'
  }
}

export function isNetworkError(err: unknown): err is NetworkError {
  return err instanceof NetworkError
}

export type NTHSCloseStatus = 'closed' | 'alreadyClosed' | 'notFound' | 'failed'
export type NTHSApprovalResult = {
  chapterId: string
  status:
    | 'approved'
    | 'alreadyApproved'
    | 'missingAdvisor'
    | 'closed'
    | 'notFound'
    | 'failed'
}
export type NTHSCloseChapter = {
  id: string
  name: string
  createdAt: string
  closedAt: string | null
  schoolName: string | null
  currentMemberCount: number
  presidents: { firstName: string; lastName: string }[]
}

export type NTHSMemberForStaff = {
  member: {
    userId: Uuid
    firstName: string
    lastName: string
    email: string
    title: NTHSTitle | null
    roleName: Role
    joinedAt: DateString
    deactivatedAt: DateString | null
    deleted: boolean
    isLastAdmin: boolean
  }
  chapter: { id: Uuid; name: string; closedAt: DateString | null }
  otherAdmins: {
    userId: Uuid
    firstName: string
    lastInitial: string
    title: NTHSTitle | null
    deleted: boolean
  }[]
}

export const axiosInstance = axios.create({
  withCredentials: true,
  baseURL: config.serverRoot,
})
const axiosFetchInstance = axios.create({
  adapter: 'fetch',
  withCredentials: true,
  baseURL: config.serverRoot,
})

async function getRecaptchaToken(action: string): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    window.grecaptcha.ready(() => {
      try {
        window.grecaptcha.execute(config.googleRecaptchaKey, { action }).then(
          (token: string) => resolve(token),
          (cause: unknown) => reject(new RecaptchaError(cause))
        )
      } catch (cause) {
        reject(new RecaptchaError(cause))
      }
    })
  })
}

async function getAdditionalConfig(action: string) {
  const token = await getRecaptchaToken(action)
  return { headers: { 'g-recaptcha-response': token } }
}

export function toNetworkError(err: unknown): NetworkError {
  if (isNetworkError(err)) {
    return err
  }

  if (axios.isAxiosError(err)) {
    const status = err.response?.status
    const data = err.response?.data
    const body: Record<string, unknown> =
      typeof data === 'object' && data !== null ? data : {}
    const str = (v: unknown) => (typeof v === 'string' ? v : undefined)
    const clientMessage = str(body.clientMessage)
    const clientTitle = str(body.clientTitle)
    const code = str(body.code)
    const serverText = clientMessage ?? str(body.err)
    const message = serverText ?? err.message ?? 'An unexpected error occurred.'
    return new NetworkError(message, {
      status,
      serverMessage: serverText,
      clientMessage,
      clientTitle,
      code,
      responseData: data,
    })
  }

  return new NetworkError(err instanceof Error ? err.message : 'Unknown error')
}

export async function httpGet<T>(path: string, config?: AxiosRequestConfig) {
  try {
    const response = await axiosInstance.get<T>(path, config)
    return response.data
  } catch (error) {
    throw toNetworkError(error)
  }
}

export async function httpPost<TResponse, TRequest = object>(
  path: string,
  body?: TRequest,
  config?: AxiosRequestConfig
) {
  try {
    const response = await axiosInstance.post<TResponse>(path, body, config)
    return response.data
  } catch (error) {
    throw toNetworkError(error)
  }
}

export async function httpPut<TResponse, TRequest = object>(
  path: string,
  body: TRequest,
  config?: AxiosRequestConfig
): Promise<TResponse> {
  try {
    const response = await axiosInstance.put<TResponse>(path, body, config)
    return response.data
  } catch (error) {
    throw toNetworkError(error)
  }
}

export async function httpPatch<TResponse, TRequest = object>(
  path: string,
  body: TRequest,
  config?: AxiosRequestConfig
): Promise<TResponse> {
  try {
    const response = await axiosInstance.patch<TResponse>(path, body, config)
    return response.data
  } catch (error) {
    throw toNetworkError(error)
  }
}

export async function httpDelete<T>(path: string, config?: AxiosRequestConfig) {
  try {
    const response = await axiosInstance.delete<T>(path, config)
    return response.data
  } catch (error) {
    throw toNetworkError(error)
  }
}

/*
 * Axios uses xhr by default (rather than fetch).
 * We need to use their fetch adapter to take advantage of the new-ish `keepalive`
 * flag. `keepalive` works like `navigator.sendBeacon` in that it is guaranteed to send
 * even after the page `unload` event fires. Unlike `sendBeacon`, it allows us to use a
 * regular post (with headers, etc...)
 *
 * see https://developer.mozilla.org/en-US/docs/Web/API/Request/keepalive
 *
 * we could switch our default axios instance to use the `fetch` adapter but
 * it seems a little risky and out of scope for this current change.
 */
export async function httpPostKeepAlive<TResponse, TRequest = object>(
  path: string,
  body: TRequest
): Promise<TResponse> {
  try {
    const response = await axiosFetchInstance.post<TResponse>(path, body, {
      headers: axiosInstance.defaults.headers.common,
      fetchOptions: {
        credentials: 'include',
        keepalive: true,
      },
    })
    return response.data
  } catch (error) {
    throw toNetworkError(error)
  }
}

export function getBootstrappedFeatureFlags() {
  return httpGet<FeatureFlagResponse>(`${API_PUBLIC_ROOT}/feature-flags`)
}

export function authStatus() {
  return httpGet<AuthStatusResponse>(`${AUTH_ROOT}/status`)
}

export function login(data: AuthPayload) {
  return httpPost<LoginResponse>(`${AUTH_ROOT}/login`, data)
}

export function logout() {
  return httpGet<LogoutResponse>(`${AUTH_ROOT}/logout`)
}

export function checkRegister(data: AuthPayload) {
  return httpPost<CheckCredentialResponse>(
    `${AUTH_ROOT}/register/checkcred`,
    data
  )
}

export function getAdminSafetyReviewCounts() {
  return httpGet<{ sessions: number; conversations: number }>(
    `${API_ROOT}/admin/safety-reviews/counts`
  )
}

export function getAdminDirectMessageReviews(page: number) {
  return httpGet<{
    conversations: DirectMessageReviewSummary[]
    isLastPage: boolean
  }>(`${API_ROOT}/admin/direct-message-reviews?page=${page}`)
}

export function getAdminDirectMessageReview(conversationId: string) {
  return httpGet<DirectMessageReview>(
    `${API_ROOT}/admin/direct-message-reviews/${conversationId}`
  )
}

export function getAdminDirectMessageHistory(
  conversationId: string,
  beforeId: string
) {
  return httpGet<DirectMessageReviewHistory>(
    `${API_ROOT}/admin/direct-message-reviews/${conversationId}/messages?beforeId=${encodeURIComponent(beforeId)}`
  )
}

export function reviewAdminDirectMessageFlags(
  conversationId: string,
  flagIds: string[]
) {
  return httpPost<{ reviewedCount: number }, { flagIds: string[] }>(
    `${API_ROOT}/admin/direct-message-reviews/${conversationId}/review`,
    { flagIds }
  )
}

export function getPastStudents() {
  return httpGet<PastStudentsResponse>(`${API_ROOT}/volunteers/past-students`)
}

export function getSessionTranslations(sessionId: Uuid) {
  return httpGet<SessionTranslationsResponse>(
    `${API_ROOT}/sessions/${sessionId}/translations`
  )
}

export function getOrCreateConversation(partnerId: Uuid) {
  return httpPost<
    GetOrCreateConversationResponse,
    GetOrCreateConversationRequest
  >(`${API_ROOT}/conversations`, { partnerId })
}

export function getDirectMessages(conversationId: Uuid) {
  return httpGet<DirectMessagesResponse>(
    `${API_ROOT}/conversations/${conversationId}/messages`
  )
}

export function markConversationSeen(conversationId: Uuid) {
  return httpPost<void>(
    `${API_ROOT}/conversations/${conversationId}/last-seen`,
    {}
  )
}

export function getUnreadDirectMessages() {
  return httpGet<UnreadDirectMessagesResponse>(
    `${API_ROOT}/conversations/unread`
  )
}

export function reportDirectMessage(
  conversationId: Uuid,
  data: ReportDirectMessagePayload
) {
  return httpPost<ReportDirectMessageResponse>(
    `${API_ROOT}/conversations/${conversationId}/report`,
    data
  )
}

export function getPastVolunteers() {
  return httpGet<PastVolunteersResponse>(`${API_ROOT}/students/past-volunteers`)
}

export function getCoachAvailabilitySharingPreference() {
  return httpGet<AvailabilitySharingPreference>(
    `${API_ROOT}/calendar/availability-sharing`
  )
}

export function saveCoachAvailabilitySharingPreference(
  decision: AvailabilitySharingDecision
) {
  return httpPost<void>(`${API_ROOT}/calendar/availability-sharing`, {
    decision,
  })
}

export function getPendingSsoLink() {
  return httpGet<PendingSsoLinkResponse>(`${AUTH_ROOT}/sso/pending-link`)
}

export function sendPendingSsoLinkCode() {
  return httpPost<void>(`${AUTH_ROOT}/sso/pending-link/send-code`, {})
}

export function confirmPendingSsoLinkCode(code: string) {
  return httpPost<LoginResponse>(`${AUTH_ROOT}/sso/pending-link/confirm-code`, {
    code,
  })
}

export function getNTHSChecklist(groupId: string) {
  return httpGet<NTHSChecklistResponse>(
    `${API_ROOT}/nths-groups/${groupId}/checklist`
  )
}

export function getNTHSHomeContent(groupId: string) {
  return httpGet<NTHSHomeContent>(
    `${API_ROOT}/nths-groups/${groupId}/home-content`
  )
}

export function getNTHSGroupActions(groupId: string) {
  return httpGet<{ groupActions: NTHSGroupAction[] }>(
    `${API_ROOT}/nths-groups/${groupId}/actions`
  )
}

export function getNTHSResources(groupId: string) {
  return httpGet<NTHSResources>(`${API_ROOT}/nths-groups/${groupId}/resources`)
}

export function getNTHSChapterImpact(groupId: string) {
  return httpGet<NTHSChapterImpactResponse>(
    `${API_ROOT}/nths-groups/${groupId}/impact`
  )
}

export function getNTHSChapterRoster(
  groupId: string,
  periodStarts?: Record<CalendarRosterPeriod, Date>,
  range?: RosterRangeBounds
) {
  return httpGet<NTHSChapterRosterResponse>(
    `${API_ROOT}/nths-groups/${groupId}/roster`,
    range
      ? {
          params: {
            rangeStartsAt: range.startsAt.toISOString(),
            rangeEndsAt: range.endsAt.toISOString(),
          },
        }
      : periodStarts
        ? {
            params: {
              weekStartsAt: periodStarts.thisWeek.toISOString(),
              lastTwoWeeksStartsAt: periodStarts.lastTwoWeeks.toISOString(),
              monthStartsAt: periodStarts.thisMonth.toISOString(),
            },
          }
        : undefined
  )
}

export function updateNTHSChecklistItemProgress(
  groupId: string,
  itemKey: string,
  data: UpdateNTHSChecklistItemProgressRequest
) {
  return httpPut<
    UpdateNTHSChecklistItemProgressResponse,
    UpdateNTHSChecklistItemProgressRequest
  >(
    `${API_ROOT}/nths-groups/${groupId}/checklist/${encodeURIComponent(itemKey)}`,
    data
  )
}

export function acceptNTHSRenewalPresidency(
  groupId: string,
  data: {
    commitments?: NTHSRenewalCommitments
    reason?: NTHSAcceptanceReason
  }
) {
  return httpPost<NTHSRenewalAcceptResponse>(
    `${API_ROOT}/nths-groups/${groupId}/renewal/accept`,
    data
  )
}

export function setShareInfoModalDismissed() {
  return httpPost<ShareInfoModalDismissedResponse>(
    `${API_ROOT}/product-flags/share-info-modal-dismissed`,
    {}
  )
}

export function adminNTHSGetChapters(ids: string[]) {
  return httpGet<{ chapters: NTHSCloseChapter[] }>(
    `${ADMIN_ROOT}/nths/chapters?ids=${ids.map(encodeURIComponent).join(',')}`
  )
}

export function adminNTHSCloseChapters(chapterIds: string[]) {
  return httpPost<{
    results: { chapterId: string; status: NTHSCloseStatus }[]
  }>(`${ADMIN_ROOT}/nths/chapters/close`, { chapterIds })
}

export function adminNTHSGetMember(chapterId: string, userId: string) {
  return httpGet<NTHSMemberForStaff>(
    `${ADMIN_ROOT}/nths/chapters/${encodeURIComponent(chapterId)}/members/${encodeURIComponent(userId)}`
  )
}

export function adminNTHSUpdateMember(
  chapterId: string,
  userId: string,
  update: NTHSMemberUpdate
) {
  return httpPut<void, NTHSMemberUpdate>(
    `${ADMIN_ROOT}/nths/chapters/${encodeURIComponent(chapterId)}/members/${encodeURIComponent(userId)}`,
    update
  )
}

type SessionReportQuery = {
  joinedBefore: QueryParamValue
  joinedAfter: QueryParamValue
  sessionRangeFrom: QueryParamValue
  sessionRangeTo: QueryParamValue
  highSchoolId: QueryParamValue
  studentPartnerOrg: QueryParamValue
  studentPartnerSite: QueryParamValue
  sponsorOrg: QueryParamValue
}

type PartnerReportQuery = {
  startDate: QueryParamValue
  endDate: QueryParamValue
  partnerOrg: QueryParamValue
}

type SessionReportReason =
  | (typeof volunteerReportReasonOptions)[number]
  | (typeof studentReportReasonOptions)[number]

export type StudentRegistrationData = {
  [K in Exclude<InputName, InputName.SIGNUP_SOURCE_ID>]?: string | null
} & {
  signupSourceId?: string | number | null
  otherSignupSource?: string
  college?: string
}

type ProfileUpdate = {
  city?: string
  college?: string
  company?: string
  country?: string
  gradeLevel?: string
  isDeactivated?: boolean
  isSharingOnlineStatus?: boolean
  mutedSubjectAlerts?: string[]
  occupation?: string[]
  preferredLanguage?: string
  publicProfileKeys?: string[]
  schoolId?: string | null
  smsConsent?: boolean
  state?: string
  userId?: Uuid
}

type AdminUserUpdate = {
  firstName?: string
  lastName?: string
  email: string
  partnerOrg?: string
  partnerSite?: string
  isVerified: boolean
  banType: UserBanType | null
  isDeactivated: boolean
  isApproved?: boolean
  partnerSchool?: string
  schoolId?: string | null
}

type ReferenceFormData = Required<
  Pick<
    ReferencePublic,
    | 'affiliation'
    | 'relationshipLength'
    | 'patient'
    | 'positiveRoleModel'
    | 'agreeableAndApproachable'
    | 'communicatesEffectively'
    | 'trustworthyWithChildren'
    | 'rejectionReason'
    | 'additionalInfo'
  >
>

type BackgroundInfoData = Partial<{
  occupation: string[]
  experience: Record<string, string | null>
  company: string
  college: string
  linkedInUrl: string
  languages: string[]
  country: string
  state: string
  city: string
  phoneNumber: string
  signupSourceId: number | string
  otherSignupSource: string
  highSchoolId: string | null
  gradeLevel: string
}>

type VolunteerRegistrationData = Omit<VolunteerAccountFormData, 'partnerKey'>

export type PresessionSurveySubmission = {
  surveyId: number
  surveyTypeId: number
  submissions: Array<{
    questionId: number
    responseChoiceId: number
    openResponse: string
  }>
}

type VerificationMethod =
  (typeof VERIFICATION_METHOD)[keyof typeof VERIFICATION_METHOD]

export default {
  getBootstrappedFeatureFlags,
  authStatus,
  login,
  logout,
  checkRegister,
  getPastStudents,
  getSessionTranslations,
  getOrCreateConversation,
  getDirectMessages,
  markConversationSeen,
  getUnreadDirectMessages,
  reportDirectMessage,
  getPastVolunteers,
  getCoachAvailabilitySharingPreference,
  saveCoachAvailabilitySharingPreference,
  getNTHSChecklist,
  updateNTHSChecklistItemProgress,
  acceptNTHSRenewalPresidency,
  setShareInfoModalDismissed,
  getVolunteerPartner(partnerId: string) {
    return httpGet<VolunteerPartnerOrgResponse>(
      `${AUTH_ROOT}/partner/volunteer?partnerId=${encodeURIComponent(
        partnerId
      )}`
    )
  },
  getStudentPartner(partnerKey: string) {
    return httpGet<StudentPartnerOrgManuallyApprovedResponse>(
      `${AUTH_ROOT}/partner/student?partnerId=${encodeURIComponent(partnerKey)}`
    )
  },
  checkHealth() {
    return httpGet<{ version: string }>(`${VERSION_ROOT}/version.json`)
  },
  async registerOpenVolunteer(data: VolunteerRegistrationData) {
    const config = await getAdditionalConfig('registerVolunteer')
    return httpPost<NewVolunteerResponse>(
      `${AUTH_ROOT}/register/volunteer/open`,
      data,
      config
    )
  },
  async registerPartnerVolunteer(
    data: VolunteerRegistrationData & { volunteerPartnerOrg: string }
  ) {
    const config = await getAdditionalConfig('registerVolunteer')
    return httpPost<NewVolunteerResponse>(
      `${AUTH_ROOT}/register/volunteer/partner`,
      data,
      config
    )
  },
  async registerStudent(data: StudentRegistrationData) {
    const config = await getAdditionalConfig('registerStudent')
    return httpPost<NewUserResponse>(
      `${AUTH_ROOT}/register/student`,
      data,
      config
    )
  },
  async registerTeacher(data: TeacherAccountFormData) {
    const config = await getAdditionalConfig('registerTeacher')
    return httpPost<NewUserResponse>(
      `${AUTH_ROOT}/register/teacher`,
      data,
      config
    )
  },
  async sendReset(data: { email: string }) {
    const config = await getAdditionalConfig('sendReset')
    return httpPost<ResetPasswordResponse>(
      `${AUTH_ROOT}/reset/send`,
      data,
      config
    )
  },
  async confirmReset(data: {
    token: string
    email: string
    password: string
    newpassword: string
  }) {
    const config = await getAdditionalConfig('resetPassword')
    return httpPost<void>(`${AUTH_ROOT}/reset/confirm`, data, config)
  },
  user() {
    return httpGet<LegacyUserResponse>(`${API_ROOT}/user`)
  },
  async sendVerification(data: {
    sendTo: string
    verificationMethod: VerificationMethod
    verificationType?: VERIFICATION_TYPE | ''
    userId?: Uuid
    firstName?: string
  }) {
    const config = await getAdditionalConfig('sendVerification')
    return httpPost<void>(`${API_ROOT}/verify/v2/send`, data, config)
  },
  confirmVerification(data: {
    sendTo: string
    verificationMethod: VerificationMethod
    verificationCode: string
    verificationType?: VERIFICATION_TYPE | ''
    forSignup?: boolean
    userId?: Uuid
  }) {
    return httpPost<ConfirmVerificationResponse>(
      `${API_ROOT}/verify/confirm`,
      data
    )
  },
  sendContact(data: {
    topic: string
    userEmail: string
    message: string
    userId?: Uuid
  }) {
    return httpPost<ContactSubmissionResponse>(`${CONTACT_API_ROOT}/send`, data)
  },
  setProfile(data: ProfileUpdate) {
    return httpPut<void>(`${API_ROOT}/user`, data)
  },
  deletePhone() {
    return httpDelete<void>(`${API_ROOT}/user/phone`)
  },
  deleteAccount() {
    return httpDelete<void>(`${API_ROOT}/user`)
  },
  getVolunteersAvailability(data: string) {
    return httpGet<AggregateAvailabitiesResponse>(
      `${API_ROOT}/volunteers/availability/${data}`
    )
  },
  getVolunteerLastUpdated() {
    return httpGet<LastHoursUpdatedResponse>(
      `${API_ROOT}/volunteers/hours-last-updated`
    )
  },
  getReferredBy(referralCode: string) {
    return httpGet<UserByReferralCodeResponse>(
      `${REFERRAL_API_ROOT}/${referralCode}`
    )
  },
  newSession(data: {
    sessionType: string // topic
    sessionSubTopic: string // subject
    docEditorVersion: number
    assignmentId?: string
    requestedVolunteerId?: string
    presessionSurvey?: PresessionSurveySubmission
  }) {
    return httpPost<CurrentSessionResponse>(`${API_ROOT}/session/new`, data)
  },
  async openSessionToAll(sessionId: string) {
    return httpPost<CurrentSessionResponse>(
      `${API_ROOT}/session/${sessionId}/open-to-all`,
      {}
    )
  },
  joinSession(data: { sessionId: Uuid; joinedFrom?: string }) {
    return httpPost<CurrentSessionResponse>(`${API_ROOT}/session/join`, data)
  },
  endSession(data: { sessionId: Uuid }) {
    return httpPost<CurrentSessionResponse>(`${API_ROOT}/session/end`, data)
  },
  currentSession() {
    return httpPost<CurrentSessionLookupResponse>(
      `${API_ROOT}/session/current`,
      {}
    )
  },
  getRecapSessionForDms(data: { sessionId: Uuid }) {
    return httpPost<CurrentSessionLookupResponse>(
      `${API_ROOT}/session/recap-dms`,
      data
    )
  },
  latestSession() {
    return httpPost<LatestSessionLookupResponse>(`${API_ROOT}/session/latest`)
  },
  getSession(sessionId: Uuid) {
    return httpGet<PublicSessionResponse>(`${API_ROOT}/session/${sessionId}`)
  },
  reportSession({
    sessionId,
    reportReason,
    reportMessage,
    source,
  }: {
    sessionId: Uuid
    reportReason: SessionReportReason
    reportMessage: string
    source?: 'session' | 'recap'
  }) {
    return httpPost<ReportMessageResponse>(
      `${API_ROOT}/session/${sessionId}/report`,
      {
        reportReason,
        reportMessage,
        source,
      }
    )
  },
  uploadSessionImage({ sessionId, image }: { sessionId?: Uuid; image: File }) {
    const formData = new FormData()
    formData.append('image', image)

    return httpPut<SessionImageUploadResponse, FormData>(
      `${API_ROOT}/session/${sessionId}/image`,
      formData
    )
  },
  async getAssignmentDocuments(assignmentId: Uuid) {
    return httpGet<AssignmentDocumentsResponse>(
      `${API_ROOT}/assignment/${assignmentId}/documents`
    )
  },
  timedOutSession(sessionId: Uuid, data: { timeout: number }) {
    return httpPost<void>(`${API_ROOT}/session/${sessionId}/timed-out`, data)
  },
  adminGetSessions({
    page,
    showBannedUsers,
    showTestUsers,
    sessionActivityFrom,
    sessionActivityTo,
    minMessagesSent,
    minSessionLength,
    studentRating,
    volunteerRating,
    firstTimeStudent,
    firstTimeVolunteer,
    isReported,
  }: {
    page: number
    showBannedUsers: QueryParamValue
    showTestUsers: QueryParamValue
    sessionActivityFrom: QueryParamValue
    sessionActivityTo: QueryParamValue
    minMessagesSent: QueryParamValue
    minSessionLength: QueryParamValue
    studentRating: QueryParamValue
    volunteerRating: QueryParamValue
    firstTimeStudent: QueryParamValue
    firstTimeVolunteer: QueryParamValue
    isReported: QueryParamValue
  }) {
    const queryParams = toQueryString({
      page,
      showBannedUsers,
      showTestUsers,
      sessionActivityFrom,
      sessionActivityTo,
      minMessagesSent,
      minSessionLength,
      studentRating,
      volunteerRating,
      firstTimeStudent,
      firstTimeVolunteer,
      isReported,
    })

    return httpGet<FilteredSessionsResponse>(
      `${API_ROOT}/sessions?${queryParams}`
    )
  },
  adminGetSession(sessionId: Uuid) {
    return httpGet<AdminSessionViewResponse>(
      `${API_ROOT}/session/${sessionId}/admin`
    )
  },
  adminReviewPendingVolunteer({
    volunteerId,
    data,
  }: {
    volunteerId: Uuid
    data: { photoIdStatus: string; volunteerId: Uuid }
  }) {
    return httpPost<void>(`${API_ROOT}/volunteers/review/${volunteerId}`, data)
  },
  adminGetVolunteersToReview(page: number) {
    return httpGet<VolunteersToReviewResponse>(
      `${API_ROOT}/volunteers/review?page=${page}`
    )
  },
  adminGetSessionNotifications(sessionId: Uuid) {
    return httpGet<SessionNotificationsResponse>(
      `${API_ROOT}/session/${sessionId}/notifications`
    )
  },
  adminGetSessionsToReview(page: number, studentFirstName: string) {
    return httpGet<SessionReviewResponse>(
      `${API_ROOT}/session/review?page=${page}&studentFirstName=${studentFirstName}`
    )
  },
  adminUpdateSession(
    sessionId: Uuid,
    data: { reviewed: boolean; toReview: boolean }
  ) {
    return httpPut<void>(`${API_ROOT}/session/${sessionId}`, data)
  },
  adminGetUser(userId: Uuid, page: number) {
    return httpGet<UserForAdminDetailWithRoleContextPublic>(
      `${API_ROOT}/user/${userId}?page=${page}`
    )
  },
  adminUpdateUser(userId: Uuid, data: AdminUserUpdate) {
    return httpPut<void>(`${API_ROOT}/user/${userId}`, data)
  },
  adminGetUsers({
    page,
    userId,
    firstName,
    lastName,
    email,
    partnerOrg,
    school,
  }: {
    page: QueryParamValue
    userId: QueryParamValue
    firstName: QueryParamValue
    lastName: QueryParamValue
    email: QueryParamValue
    partnerOrg: QueryParamValue
    school: QueryParamValue
  }) {
    const queryParams = toQueryString({
      page,
      userId,
      firstName,
      lastName,
      email,
      partnerOrg,
      school,
    })

    return httpGet<UsersForAdminResponse>(`${API_ROOT}/users?${queryParams}`)
  },
  adminGetIneligibleStudents(page: number) {
    return httpGet<IneligibleStudentsResponse>(
      `${ELIGIBILITY_API_ROOT}/ineligible-students?page=${page}`
    )
  },
  adminGetSchool(schoolId: Uuid) {
    return httpGet<AdminSchoolResponse>(`${ADMIN_ROOT}/school/${schoolId}`)
  },
  adminGetSchools({
    name,
    state,
    city,
    ncesId,
    isPartner,
    page,
  }: {
    name: QueryParamValue
    state: QueryParamValue
    city: QueryParamValue
    ncesId: QueryParamValue
    isPartner: QueryParamValue
    page: number
  }) {
    const queryParams = toQueryString({
      name,
      state,
      city,
      ncesId,
      isPartner,
      page,
    })
    return httpGet<AdminSchoolsResponse>(`${ADMIN_ROOT}/schools?${queryParams}`)
  },
  adminUpdateSchool(
    schoolId: Uuid,
    data: {
      name: string
      city: string
      state: string
      zip: string
      isApproved: boolean
    }
  ) {
    return httpPut<void>(`${ELIGIBILITY_API_ROOT}/school/${schoolId}`, data)
  },
  adminUpdateSchoolApproval(data: { schoolId: Uuid; isApproved: boolean }) {
    return httpPost<void>(`${ELIGIBILITY_API_ROOT}/school/approval`, data)
  },
  adminUpdateSchoolPartnerStatus(data: { schoolId: Uuid; isPartner: boolean }) {
    return httpPost<void>(`${ELIGIBILITY_API_ROOT}/school/partner`, data)
  },
  adminGetPartnerSchools() {
    return httpGet<PartnerSchool[]>(`${ADMIN_ROOT}/schools/partner-schools`)
  },
  adminUploadRosterStudents(data: FormData) {
    return httpPost<RosterStudentsResponse>(
      `${ADMIN_ROOT}/roster-students`,
      data
    )
  },
  adminCleverRoster(districtId: string) {
    return httpPost<CleverRosterResponse>(`${ADMIN_ROOT}/clever/roster`, {
      districtId,
    })
  },
  adminCleverAddSchoolMapping(
    cleverSchoolId: string,
    upchieveSchoolId: string
  ) {
    return httpPost<void>(`${ADMIN_ROOT}/clever/school`, {
      cleverSchoolId,
      upchieveSchoolId,
    })
  },
  adminGetSessionReport({
    joinedBefore,
    joinedAfter,
    sessionRangeFrom,
    sessionRangeTo,
    highSchoolId,
    studentPartnerOrg,
    studentPartnerSite,
    sponsorOrg,
  }: SessionReportQuery) {
    const queryParams = toQueryString({
      joinedBefore,
      joinedAfter,
      sessionRangeFrom,
      sessionRangeTo,
      highSchoolId,
      studentPartnerOrg,
      studentPartnerSite,
      sponsorOrg,
    })
    return httpGet<SessionReportResponse>(
      `${API_ROOT}/reports/session-report?${queryParams}`,
      {
        timeout: 300000,
      }
    )
  },
  adminGetUsageReport({
    joinedBefore,
    joinedAfter,
    sessionRangeFrom,
    sessionRangeTo,
    highSchoolId,
    studentPartnerOrg,
    studentPartnerSite,
    sponsorOrg,
  }: SessionReportQuery) {
    const queryParams = toQueryString({
      joinedBefore,
      joinedAfter,
      sessionRangeFrom,
      sessionRangeTo,
      highSchoolId,
      studentPartnerOrg,
      studentPartnerSite,
      sponsorOrg,
    })
    return httpGet<UsageReportResponse>(
      `${API_ROOT}/reports/usage-report?${queryParams}`,
      {
        timeout: 300000,
      }
    )
  },
  adminGetVolunteerTelecomReport({
    startDate,
    endDate,
    partnerOrg,
  }: PartnerReportQuery) {
    const queryParams = toQueryString({
      startDate,
      endDate,
      partnerOrg,
    })
    return httpGet<TelecomReportResponse>(
      `${API_ROOT}/reports/volunteer-telecom-report?${queryParams}`,
      {
        timeout: 300000,
      }
    )
  },
  adminGetPartnerAnalyticsReport({
    startDate,
    endDate,
    partnerOrg,
  }: PartnerReportQuery) {
    const queryParams = toQueryString({
      startDate,
      endDate,
      partnerOrg,
    })
    return httpGet<ArrayBuffer>(
      `${API_ROOT}/reports/partner-analytics-report?${queryParams}`,
      {
        timeout: 300000,
        headers: {
          'Content-Disposition': 'attachment; filename=analytics-report.xlsx',
          'Content-Type':
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        },
        responseType: 'arraybuffer',
      }
    )
  },
  adminGetStudentPartners() {
    return httpGet<StudentPartnerOrgsResponse>(
      `${AUTH_ROOT}/partner/student-partners`
    )
  },
  adminGetVolunteerPartners() {
    return httpGet<VolunteerPartnerOrgsResponse>(
      `${AUTH_ROOT}/partner/volunteer-partners`
    )
  },
  adminGetSponsorOrgs() {
    return httpGet<SponsorOrgsResponse>(`${AUTH_ROOT}/partner/sponsor-orgs`)
  },
  adminGetZipCodes(zipCode: string) {
    return httpGet<ZipCodeResponse>(
      `${ELIGIBILITY_API_ROOT}/zip-codes/${zipCode}`
    )
  },
  adminGetUserIdFromEmail(email: string) {
    return httpGet<UserIdByEmailResponse>(`${API_ROOT}/user/email/${email}`)
  },
  adminNTHSAffiliateWithSchool(data: { chapterIds: string[] }) {
    return httpPost<{ results: NTHSApprovalResult[] }>(
      `${ADMIN_ROOT}/nths/school-affiliation`,
      data
    )
  },
  getQuestions(data: { category: string }) {
    return httpPost<QuestionsResponse>(`${API_ROOT}/training/questions`, data)
  },
  getQuizScore(data: { category: string; idAnswerMap: AnswerMap }) {
    return httpPost<QuizScoreResponse>(`${API_ROOT}/training/score`, data)
  },
  getReviewMaterials(data: string) {
    return httpGet<ReviewMaterialPublic[]>(
      `${API_ROOT}/training/review/${data}`
    )
  },
  getTrainingCourse(courseKey: UpchieveTrainingCourseKeyEnum) {
    return httpGet<TrainingCourseResponse>(
      `${API_ROOT}/training/course/${courseKey}`
    )
  },
  recordTrainingCourseProgress(
    courseKey: UpchieveTrainingCourseKeyEnum,
    materialKey: string
  ) {
    return httpPost<UserTrainingCourseProgressUpdatePublic>(
      `${API_ROOT}/training/course/${courseKey}/progress`,
      {
        materialKey,
      }
    )
  },
  updateSchedule(data: { availability: Availability; tz: string }) {
    return httpPost<SaveCalendarResponse>(`${API_ROOT}/calendar/save`, data)
  },
  getWaitTimes() {
    return httpGet<WaitTimeHeatMapResponse>(
      `${API_ROOT}/stats/volunteer/heatmap`
    )
  },
  getVolunteerFacingStats() {
    return httpGet<{
      ongoingSessions: number
      studentsOnline?: number // Remove after merge and make the below non-optional
      studentsServedThisYear?: number
      activeSessions?: {
        id: string
        subjectDisplayName: string
        durationMinutes: number
      }[]
    }>(`${API_ROOT}/stats/volunteer`)
  },
  joinVolunteerQueue(clientUUID: string) {
    return httpPost<JoinQueueResultPublic>(
      `${API_ROOT}/volunteers/queue/join`,
      {
        clientUUID,
      }
    )
  },
  leaveVolunteerQueue() {
    return httpPost<void>(`${API_ROOT}/volunteers/queue/leave`)
  },
  checkInToVolunteerQueue() {
    return httpPost<CheckInToQueueResponse>(
      `${API_ROOT}/volunteers/queue/check-in`
    )
  },
  getVolunteerQueueStatus() {
    return httpGet<GetQueueStatusResponse & { checkIn?: CheckIn | null }>(
      `${API_ROOT}/volunteers/queue`
    )
  },
  searchSchool({ query }: { query: string }) {
    return httpGet<SchoolSearchResponse>(
      `${ELIGIBILITY_API_ROOT}/school/search?q=${encodeURIComponent(query)}`
    )
  },
  checkStudentEligibility({
    email,
    gradeLevel,
    referredByCode,
    schoolId,
    zipCode,
  }: {
    email: string
    gradeLevel?: string
    referredByCode: string | null
    schoolId?: string
    zipCode: string
  }) {
    return httpPost<CheckEligibilityPublic>(`${ELIGIBILITY_API_ROOT}/check`, {
      email,
      gradeLevel,
      referredByCode,
      schoolId,
      zipCode,
    })
  },
  checkTeacherEligibility({ schoolId }: { schoolId: string }) {
    const queryParams = toQueryString({ schoolId })
    return httpGet<IsEligibleResponse>(
      `${ELIGIBILITY_API_ROOT}/check/teacher?${queryParams}`
    )
  },
  checkIpAddress() {
    return httpGet<void>(`${ELIGIBILITY_API_ROOT}/ip-check`)
  },
  checkIfMessageIsClean(data: CheckMessageRequest) {
    return httpPost<ModerateMessageResponse>(
      `${API_ROOT}/moderate/message`,
      data
    )
  },
  checkIfVideoFrameIsClean(data: FormData) {
    return httpPost<void, FormData>(`${API_ROOT}/moderate/video-frame`, data)
  },
  checkReference(referenceId: Uuid) {
    return httpGet<void>(`${REFERENCE_API_ROOT}/${referenceId}`)
  },
  saveReferenceForm(referenceId: Uuid, data: ReferenceFormData) {
    return httpPost<void>(`${REFERENCE_API_ROOT}/${referenceId}/submit`, data)
  },
  uploadVolunteerPhoto(file: File | Blob) {
    const formData = new FormData()
    formData.append('file', file)
    return httpPut<VolunteerPhotoUploadResponse, FormData>(
      `${API_ROOT}/user/volunteer-approval/photo`,
      formData
    )
  },
  addBackgroundInfo(data: BackgroundInfoData) {
    return httpPost<void>(
      `${API_ROOT}/user/volunteer-approval/background-information`,
      data
    )
  },
  submitSurvey(survey: SurveySubmissionPayload) {
    return httpPost<void>(`${API_ROOT}/survey/save`, survey)
  },
  getSurveyById(surveyId: number) {
    return httpGet<SurveyDefinitionResponse>(`${API_ROOT}/surveys/${surveyId}`)
  },
  getPresessionSurvey(subjectName: string) {
    return httpGet<SurveyQueryResponsePublic>(
      `${API_ROOT}/survey/presession?subject=${subjectName}`
    )
  },
  getPresessionSurveyResponse(sessionId: Uuid) {
    return httpGet<VolunteerContextResponsePublic>(
      `${API_ROOT}/survey/presession/response/${sessionId}`
    )
  },
  getPostsessionSurvey(
    subjectName: string,
    sessionId: Uuid,
    role: SessionUserRole
  ) {
    return httpGet<SurveyDefinitionResponse>(
      `${API_ROOT}/survey/postsession?subject=${subjectName}&sessionId=${sessionId}&role=${role}`
    )
  },
  getPostsessionSurveyResponse(sessionId: Uuid, role: SessionUserRole) {
    return httpGet<PostsessionSurveyResponsePublic[]>(
      `${API_ROOT}/survey/postsession/response?sessionId=${sessionId}&role=${role}`
    )
  },
  getImpactStudySurvey() {
    return httpGet<SurveyQueryResponsePublic>(`${API_ROOT}/survey/impact-study`)
  },
  getUserProductFlags() {
    return httpGet<UserProductFlagsResponse>(`${API_ROOT}/product-flags`)
  },
  updateFavoriteVolunteerStatus(
    volunteerId: Uuid,
    data: { isFavorite: boolean; sessionId?: Uuid }
  ) {
    return httpPost<IsFavoriteVolunteerResponse>(
      `${API_ROOT}/students/favorite-volunteers/${volunteerId}`,
      data
    )
  },
  getRemainingFavoriteVolunteers() {
    return httpGet<RemainingFavoriteAmountResponse>(
      `${API_ROOT}/students/remaining-favorite-volunteers`
    )
  },
  checkIsFavoriteVolunteer(volunteerId: Uuid) {
    return httpGet<IsFavoriteVolunteerResponse>(
      `${API_ROOT}/students/favorite-volunteers/${volunteerId}`
    )
  },
  getSessionHistory(filter: {
    studentFirstName?: string
    volunteerFirstName?: string
    studentId?: Uuid
    subjectName?: string
    volunteerId?: Uuid
  }) {
    const queryParams = toQueryString(filter)
    return httpGet<SessionHistoryResponse>(
      `${API_ROOT}/sessions/history${queryParams.length ? `?${queryParams}` : ''}`
    )
  },
  getTotalSessionHistory(filter: { studentId?: Uuid; volunteerId?: Uuid }) {
    const queryParams = toQueryString(filter)
    return httpGet<SessionHistoryTotalResponse>(
      `${API_ROOT}/sessions/history/total${queryParams.length ? `?${queryParams}` : ''}`
    )
  },
  getVolunteerFirstSessionDate() {
    return httpGet<FirstSessionDateResponse>(
      `${API_ROOT}/sessions/first-session-date`
    )
  },
  getSessionRecap(sessionId: Uuid) {
    return httpGet<SessionRecapResponse>(
      `${API_ROOT}/sessions/${sessionId}/recap`
    )
  },
  getStudentSignupSources() {
    return httpGet<StudentSignupSourceResponse>(
      `${ELIGIBILITY_API_ROOT}/signup-sources/students`
    )
  },
  adminGetActivePartnersForStudent(studentId: Uuid) {
    return httpGet<ActivePartnerOrgsResponse>(
      `${API_ROOT}/students/partners/active?student=${studentId}`
    )
  },
  getSubjects() {
    return httpGet<SubjectsResponse>(`${API_ROOT}/subjects`)
  },
  getIsSubjectValid(subject: string, topic: string) {
    return httpGet<IsValidSubjectResponse>(
      `${API_ROOT}/subjects/is-valid?subject=${subject}&topic=${topic}`
    )
  },
  getTrainingSubjects() {
    return httpGet<TrainingResponse>(`${API_ROOT}/subjects/training`)
  },
  isSessionRecapEligible(
    sessionId: Uuid,
    data: { studentId: Uuid; volunteerId: Uuid }
  ) {
    return httpPost<SessionRecapEligibilityResponse>(
      `${API_ROOT}/sessions/history/${sessionId}/eligible`,
      data
    )
  },
  getProgressReportForSession(sessionId: Uuid) {
    return httpGet<ProgressReportPublic | 'OK'>(
      `${API_ROOT}/progress-reports/sessions/${sessionId}`
    )
  },
  getProgressReportsForSubject(subject: string, page: number) {
    return httpGet<ProgressReportSessionPaginateResponse>(
      `${API_ROOT}/progress-reports/subjects/${subject}?page=${page}`
    )
  },
  getProgressReportSummariesForSubject(subject: string) {
    return httpGet<ProgressReportSummaryPublic[]>(
      `${API_ROOT}/progress-reports/summaries/${subject}`
    )
  },
  getLatestProgressReportOverviewForSubject(subject: string) {
    return httpGet<ProgressReportPublic | 'OK'>(
      `${API_ROOT}/progress-reports/summaries/${subject}/latest`
    )
  },
  updateProgressReportsReadStatus(reportIds: string[]) {
    return httpPost<void>(`${API_ROOT}/progress-reports/read`, {
      reportIds,
    })
  },
  getUnreadProgressReports() {
    return httpGet<ProgressReportOverviewSubjectStatPublic[]>(
      `${API_ROOT}/progress-reports/overview/stats`
    )
  },
  getLatestProgressReportOverviewSubject() {
    return httpGet<string>(
      `${API_ROOT}/progress-reports/overview/latest/subject`
    )
  },
  getProgressReportSurvey() {
    return httpGet<SurveyDefinitionResponse>(
      `${API_ROOT}/survey/progress-report`
    )
  },
  getProgressReportSurveyResponses(progressReportId: string) {
    return httpGet<GetSimpleSurveyResponse>(
      `${API_ROOT}/survey/progress-report/${progressReportId}/response`
    )
  },
  getTeacherClasses() {
    return httpGet<TeacherClassWithStudentsResponse>(
      `${API_ROOT}/teachers/classes`
    )
  },
  createTeacherClass(className: string, topicId: number | null) {
    return httpPost<TeacherClassResponse>(`${API_ROOT}/teachers/class`, {
      className,
      topicId,
    })
  },
  getStudentsInTeacherClass(classId: Uuid) {
    return httpGet<StudentsInTeacherClassResponse>(
      `${API_ROOT}/teachers/class/${classId}/students`
    )
  },
  getTeacherClassById(classId: Uuid) {
    return httpGet<TeacherClassResponse>(
      `${API_ROOT}/teachers/class/${classId}`
    )
  },
  getStudentSessionDetails(studentId: Uuid) {
    return httpGet<SessionDetailResponse>(
      `${API_ROOT}/sessions/student/${studentId}`
    )
  },
  getTopics() {
    return httpGet<TopicsResponse>(`${API_ROOT}/topics`)
  },
  saveBigFutureEmailForStudy(email: string) {
    return httpPost<void>(`${ELIGIBILITY_API_ROOT}/big-future/email`, {
      email,
    })
  },
  addStudentToClass({
    email,
    classCode,
    gradeLevel,
  }: {
    email: string
    classCode: string
    gradeLevel: string
  }) {
    return httpPost<StudentClassResponse>(`${API_PUBLIC_ROOT}/students/class`, {
      email,
      classCode,
      gradeLevel,
    })
  },
  getAllMessagesForBotConversation(conversationId: Uuid) {
    return httpGet<TutorBotTranscriptPublic>(
      `${API_ROOT}/tutor-bot/conversations/${conversationId}`
    )
  },
  getOrCreateTutorBotConversationWithMessagesBySessionId(sessionId: Uuid) {
    return httpPut<TutorBotTranscriptPublic>(
      `${API_ROOT}/session/${sessionId}/tutor-bot-conversation`,
      {}
    )
  },
  sendTutorBotMessage({
    userId,
    conversationId,
    message,
    senderUserType,
    sessionId,
    subjectName,
    snapshotBlob,
  }: TutorBotAddMessagePayload) {
    const form = new FormData()
    form.append('userId', userId)
    form.append('message', message)
    form.append('senderUserType', senderUserType)
    form.append('subjectName', subjectName)
    if (sessionId) {
      form.append('sessionId', sessionId)
    }
    if (snapshotBlob) {
      form.append('snapshot', snapshotBlob, 'whiteboard.jpg')
    }

    return httpPost<TutorBotAddMessageResponsePublic, FormData>(
      `${API_ROOT}/tutor-bot/conversations/${conversationId}/message`,
      form
    )
  },
  getStudentClasses() {
    return httpGet<ActiveStudentClassesResponse>(`${API_ROOT}/students/classes`)
  },
  getStudentAssignments() {
    return httpGet<StudentAssignmentsResponse>(
      `${API_ROOT}/students/assignments`
    )
  },
  getAssignmentById(assignmentId: string) {
    return httpGet<AssignmentResponse>(`${API_ROOT}/assignment/${assignmentId}`)
  },
  upsertAssignment(formData: FormData) {
    return httpPut<TeacherUpsertAssignmentResponse, FormData>(
      `${API_ROOT}/teachers/assignment`,
      formData
    )
  },
  createAssignments(formData: FormData) {
    return httpPost<TeacherCreateAssignmentsResponse, FormData>(
      `${API_ROOT}/teachers/assignments`,
      formData
    )
  },
  getAssignmentsByClassId(classId: string) {
    return httpGet<TeacherAssignmentsResponse>(
      `${API_ROOT}/teachers/class/${classId}/assignments`
    )
  },
  getStudentAssignmentCompletion(assignmentId: Uuid) {
    return httpGet<StudentAssignmentCompletionResponse>(
      `${API_ROOT}/assignment/${assignmentId}/students`
    )
  },
  getAssignmentForSession(sessionId: Uuid) {
    return httpGet<StudentAssignmentResponse>(
      `${API_ROOT}/session/${sessionId}/assignment`
    )
  },
  deleteAssignment(assignmentId: Uuid) {
    return httpDelete<void>(`${API_ROOT}/assignment/${assignmentId}`)
  },
  updateTeacherClass({
    classData,
  }: {
    classData: { id: Uuid; className: string; topicId: number }
  }) {
    return httpPost<UpdateTeacherClassResponse>(
      `${API_ROOT}/teachers/class/update`,
      classData
    )
  },
  deactivateTeacherClass(data: { id: Uuid }) {
    return httpPost<UpdateTeacherClassResponse>(
      `${API_ROOT}/teachers/class/deactivate`,
      data
    )
  },
  removeStudentFromClass({
    studentId,
    classId,
  }: {
    studentId: Uuid
    classId: Uuid
  }) {
    return httpDelete<RemovedStudentFromClassResponse>(
      `${API_ROOT}/teachers/class/${classId}/student/${studentId}/remove`
    )
  },
  getUserRewards(offset: number) {
    return httpGet<UserRewardResponse>(`${API_ROOT}/rewards?offset=${offset}`)
  },
  getOrCreateSessionMeeting(sessionId: Uuid) {
    return httpPost<SessionMeetingResponse>(
      `${API_ROOT}/sessions/${sessionId}/meeting`
    )
  },
  startSessionMeetingTranscription(sessionId: Uuid) {
    return httpPost<StartTranscriptionResponse>(
      `${API_ROOT}/sessions/${sessionId}/meeting/start-transcription`
    )
  },
  startSessionRecording(sessionId: string) {
    return httpPost<StartRecordingResponse>(
      `${API_ROOT}/sessions/${sessionId}/meeting/start-recording`
    )
  },
  addVolunteerRoleForStudent() {
    return httpPost<void>(`${API_ROOT}/user/roles/volunteer`)
  },
  joinNThs() {
    return httpPost<void>(`${API_ROOT}/nths-groups/at-large/member`, {})
  },
  switchActiveRole(activeRole: 'student' | 'volunteer') {
    return httpPut<SwitchActiveRoleResponse>(`${API_ROOT}/user/roles/active`, {
      activeRole,
    })
  },
  getVolunteerPresence() {
    return httpGet<VolunteerPresenceResponse>(`${API_ROOT}/volunteers/presence`)
  },
  upsertImpactStudyCampaign(campaign: ImpactStudyCampaign) {
    return httpPost<ImpactStudyEnrollmentResponse>(
      `${API_ROOT}/product-flags/impact-study-campaigns`,
      { campaign }
    )
  },
  sendReferralText(phoneNumber: string) {
    return httpPost<SendReferralLinkResponse>(
      `${API_ROOT}/send-referral-text`,
      {
        phoneNumber,
      }
    )
  },
  trackPresenceActive(clientUUID: string) {
    return httpPost<void>(`${API_ROOT}/user/track-presence/active`, {
      clientUUID,
    })
  },
  trackPresencePassive(clientUUID: string) {
    return httpPostKeepAlive<void>(`${API_ROOT}/user/track-presence/passive`, {
      clientUUID,
    })
  },
  completeGoogleSsoVolunteerSignup(data: {
    terms: boolean
    firstName: string
    lastName: string
    phone: string
    signupSourceId: number
    otherSignupSource?: string
  }) {
    return httpPut<void>(`${API_ROOT}/user/volunteer/complete-sso-signup`, data)
  },
  getNTHSGroupsForUser() {
    return httpGet<NTHSGroupsResponse>(`${API_ROOT}/nths-groups`)
  },
  getNTHSGroupByCode(code: string) {
    return httpGet<NTHSInviteCodeResponse>(
      `${API_PUBLIC_ROOT}/nths-groups/${code}`
    )
  },
  updateNTHSGroupMember(
    groupId: string,
    userId: string,
    data: NTHSMemberUpdate
  ) {
    return httpPut<void, NTHSMemberUpdate>(
      `${API_ROOT}/nths-groups/${groupId}/members/${userId}`,
      data
    )
  },
  leaveNthsChapter(groupId: string) {
    return httpDelete<void>(`${API_ROOT}/nths-groups/${groupId}/leave`)
  },
  joinVolunteerToNTHSGroup({
    email,
    inviteCode,
  }: {
    email: string
    inviteCode: string
  }) {
    return httpPost<
      NTHSJoinGroupResponse & { isExistingStudent?: boolean },
      { email: string; inviteCode: string }
    >(`${API_PUBLIC_ROOT}/nths-groups/join`, { email, inviteCode })
  },
  joinStudentToNTHSGroup(inviteCode: string, secondaryEmail?: string) {
    return httpPost<
      Pick<NTHSGroupsResponse, 'groups'>,
      { inviteCode: string; secondaryEmail?: string }
    >(`${API_ROOT}/nths-groups/invite/student`, { inviteCode, secondaryEmail })
  },
  createNTHSGroup() {
    return httpPost<NTHSNewGroupResponse>(`${API_ROOT}/nths-groups/new`)
  },
  editNTHSGroup({ groupId, name }: { groupId: string; name: string }) {
    return httpPut<NTHSGroupPublicResponse, { name: string }>(
      `${API_ROOT}/nths-groups/${groupId}`,
      { name }
    )
  },
  createActionForNTHSGroup(groupId: string, action: NTHSActionName) {
    return httpPost<NTHSCreateActionResponse, { action: NTHSActionName }>(
      `${API_ROOT}/nths-groups/${groupId}/actions`,
      { action }
    )
  },
  submitSchoolAffiliation(groupId: string, advisorInfo: AdvisorInfo) {
    return httpPost<NTHSSchoolAffiliationResponse, AdvisorInfo>(
      `${API_ROOT}/nths-groups/${groupId}/submit-school-affiliation`,
      advisorInfo
    )
  },
  getNTHSApplicationEligibility(schoolId?: string) {
    return httpGet<NTHSApplicationEligibilityResponse>(
      `${API_ROOT}/nths-application/eligibility`,
      schoolId ? { params: { schoolId } } : undefined
    )
  },
  submitNTHSApplication(data: {
    schoolId?: string
    unlistedSchool?: NTHSUnlistedSchool
    gradeLevel: string
    responses: Record<string, string | boolean>
  }) {
    return httpPost<NTHSCandidateApplicationResponse, typeof data>(
      `${API_ROOT}/nths-application`,
      data
    )
  },
  createTutorBotSession(data: ConversationPayload) {
    return httpPost<TutorBotNewConversationPublic, ConversationPayload>(
      `${API_ROOT}/tutor-bot/conversations`,
      data
    )
  },
  updateTutorBotConversationWithSessionId(
    conversationId: Uuid,
    sessionId: Uuid
  ) {
    return httpPatch<void>(
      `${API_ROOT}/tutor-bot/conversations/${conversationId}`,
      {
        sessionId,
      }
    )
  },
  totpEnroll() {
    return httpPost<{ qrUrl: string }>(`${API_ROOT}/totp/enroll`, {})
  },
  totpVerify(token: string) {
    return httpPost<{ verified: boolean }>(`${API_ROOT}/totp/verify`, {
      token,
    })
  },
  updateSessionLastSeen(sessionId: Uuid, userId: Uuid) {
    return httpPost<void>(
      `${API_ROOT}/session/${sessionId}/recap/${userId}/update-last-seen`,
      {}
    )
  },
  checkForUnreadDMs() {
    return httpGet<UnreadDmsResponse>(`${API_ROOT}/sessions/unread-dms`)
  },
  submitEssayReview(data: {
    subject: AsyncReviewSubject
    essay: string
    essayPurpose?: string
    essayPrompt?: string
    additionalContext?: string
    reviewReasons: string[]
    reviewEmail: string
  }) {
    return httpPost<{
      essayReview: {
        id: Uuid
        status: EssayReviewStatus
        submittedAt: DateString
      }
    }>(`${API_ROOT}/essay-reviews`, data)
  },
  adminGetEssayReviews() {
    return httpGet<{ essayReviews: EssayReviewSubmission[] }>(
      `${ADMIN_ROOT}/essay-reviews`
    )
  },
  getEssayReviewsForVolunteer() {
    return httpGet<{
      essayReviews: EssayReviewSubmissionForVolunteer[]
    }>(`${API_ROOT}/essay-reviews/list`)
  },
  getPendingAsyncReviewCount() {
    return httpGet<{ count: number }>(`${API_ROOT}/essay-reviews/count`)
  },
  submitVolunteerEssayReview(submissionId: string, review: string) {
    return httpPost<void>(
      `${API_ROOT}/essay-reviews/volunteer/${submissionId}/reviews`,
      { review }
    )
  },
  getEssayReviewEmailPreference() {
    return httpGet<{ optedIn: boolean }>(
      `${API_ROOT}/essay-reviews/volunteer/email-preference`
    )
  },
  updateEssayReviewEmailPreference(optedIn: boolean) {
    return httpPost<void>(
      `${API_ROOT}/essay-reviews/volunteer/email-preference`,
      { optedIn }
    )
  },
  adminGetEssayReview(submissionId: string) {
    return httpGet<{ essayReview: EssayReviewSubmission }>(
      `${ADMIN_ROOT}/essay-reviews/${submissionId}`
    )
  },
  adminUpdateEssayReview(submissionId: string, status: EssayReviewStatus) {
    return httpPost<{ essayReview: EssayReviewSubmission }>(
      `${ADMIN_ROOT}/essay-reviews/${submissionId}`,
      { status }
    )
  },
  adminSendEssayReviews(submissionId: Uuid, finalReviews: string[]) {
    return httpPost<{ essayReview: EssayReviewSubmission }>(
      `${ADMIN_ROOT}/essay-reviews/${submissionId}/send`,
      { finalReviews }
    )
  },
}
