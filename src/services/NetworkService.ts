import config from '@/config'
import axios from 'axios'
import type { AxiosError, AxiosRequestConfig } from 'axios'
import type { ImpactStudyCampaign } from '@/types'
import type { UserRewardResponse } from '@/contracts/rewards'
import type {
  SaveCalendarResponse,
  WaitTimeHeatMapResponse,
} from '@/types/availability'
import type { SendReferralLinkResponse, UserBanType } from '@/types/users'
import type {
  AggregateAvailabilitiesResponse,
  LastHoursUpdatedResponse,
  VolunteerPresenceResponse,
} from '@/types/volunteers'
import type {
  CheckEligibilityPublic,
  IsEligibleResponse,
  SchoolSearchResponse,
  StudentSignupSourceResponse,
} from '@/contracts/eligibility'
import type {
  ActivePartnerOrgsResponse,
  SponsorOrgsResponse,
  StudentPartnerOrgResponse,
  StudentPartnerOrgsResponse,
  VolunteerPartnerOrgResponse,
  VolunteerPartnerOrgsResponse,
} from '@/contracts/partner-orgs'
import type {
  ImpactStudyEnrollmentResponse,
  UserProductFlagsResponse,
} from '@/contracts/product-flags'
import type {
  NTHSAcceptanceReason,
  NTHSActionName,
  NTHSCreateActionResponse,
  NTHSGroupAction,
  NTHSGroupPublicResponse,
  NTHSGroupsResponse,
  NTHSInviteCodeResponse,
  NTHSJoinGroupResponse,
  NTHSMemberUpdate,
  NTHSNewGroupResponse,
  NTHSRenewalAcceptResponse,
  NTHSRenewalCommitments,
  NTHSSchoolAffiliationResponse,
  NTHSTitle,
  Role,
} from './NTHSGroupService'
import type {
  NTHSChapterImpactResponse,
  NTHSChapterRosterResponse,
  NTHSHomeContent,
  NTHSResources,
} from '@upchieve/api-contracts/nths-groups'
import type {
  NTHSCandidateApplicationResponse,
  NTHSUnlistedSchool,
} from './NTHSApplicationService'
import type {
  CalendarRosterPeriod,
  RosterRangeBounds,
} from './NTHSRosterService'
import type { AdvisorInfo } from '@/components/NTHS/SchoolAffiliation/school-affiliation-machine'
import type {
  CurrentSessionPublic,
  SessionMeetingResponse,
} from '@/types/sessions'
import type {
  AdminSessionViewResponse,
  CurrentSessionLookupResponse,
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
import type { AnswerMap } from '@/services/TrainingService'
import type {
  QuestionsResponse,
  QuizScoreResponse,
  ReviewMaterialPublic,
  TrainingCourseResponse,
  UserTrainingCourseProgressUpdatePublic,
} from '@/types/training'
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
import type { SubjectsResponse, TopicsResponse } from '@/types/subjects'
import type { TrainingResponse } from '@/types/training'
import type { CheckMessageRequest } from '@/services/ModerationService'
import type { InputName } from '@/services/SignUpService/StudentSignUpService'
import type { DateString, ISODateString, Uuid } from '@/types/shared'
import type {
  TutorBotAddMessagePayload,
  TutorBotAddMessageResponsePublic,
  TutorBotCreateConvoPayload,
  TutorBotNewConversationPublic,
  TutorBotTranscriptPublic,
} from '@/types/bot-conversations'
import type {
  PastStudentsResponse,
  VolunteersToReviewResponse,
} from '@/types/volunteers'
import type {
  ActiveStudentClassesResponse,
  RemovedStudentFromClassResponse,
  StudentClassResponse,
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
} from '@/types/progress-reports'
import type {
  IneligibleStudentsResponse,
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
import type { ZipCodeResponse } from '@/types/zip-codes'
import type { FeatureFlagResponse } from '@/contracts/analytics'
import type {
  SessionReportResponse,
  TelecomReportResponse,
  UsageReportResponse,
} from '@/types/reports'
import type {
  LoginResponse,
  AuthStatusResponse,
  CheckCredentialResponse,
  AuthPayload,
  ConfirmVerificationResponse,
  ExistingUserResponse,
  NewUserResponse,
  NewVolunteerResponse,
  ResetPasswordResponse,
  UserByReferralCodeResponse,
} from '@/contracts/auth'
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

export function isNetworkError(err: unknown): err is NetworkError {
  return err instanceof NetworkError
}

export type NTHSCloseStatus = 'closed' | 'alreadyClosed' | 'notFound' | 'failed'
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
    title: NTHSTitle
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
    title: NTHSTitle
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
      window.grecaptcha.execute(config.googleRecaptchaKey, { action }).then(
        (token: string) => resolve(token),
        () => reject()
      )
    })
  })
}

async function getAdditionalConfig(action: string) {
  const token = await getRecaptchaToken(action)
  return { headers: { 'g-recaptcha-response': token } }
}

export async function httpGetDeprecated<T>(path: string, config?: object) {
  return axiosInstance.get<T>(path, config)
}

// TODO: Use generics instead of Object.
// TODO: Move NetworkError conversion into these helpers instead of
// converting it in each method through `_axiosErrorHandler`
export async function httpPostDeprecated<T>(
  path: string,
  data?: object,
  config?: AxiosRequestConfig
) {
  return axiosInstance.post<T>(path, data, config)
}

export async function httpPutDeprecated<T>(
  path: string,
  data: object,
  config?: AxiosRequestConfig
) {
  return axiosInstance.put<T>(path, data, config)
}

export async function httpPatchDeprecated<T>(
  path: string,
  data: object,
  config?: AxiosRequestConfig
) {
  return axiosInstance.patch<T>(path, data, config)
}

export async function httpDeleteDeprecated<T>(
  path: string,
  config?: AxiosRequestConfig
) {
  return axiosInstance.delete<T>(path, config)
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

// TODO: Update to follow new HTTP pattern
export async function httpPostDeprecatedKeepAlive<T>(
  path: string,
  data: object
) {
  return axiosFetchInstance.post<T>(path, data, {
    headers: axiosInstance.defaults.headers.common,
    fetchOptions: {
      credentials: 'include',
      keepalive: true,
    },
  })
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
  return httpGet<void>(`${AUTH_ROOT}/logout`)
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
  return httpPost<{ shareInfoModalDismissedAt: ISODateString }>(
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

type ModerateMessageResponse =
  | { isClean: { failures: Record<string, string[]> } }
  | { err: string }

type VerificationMethod =
  (typeof VERIFICATION_METHOD)[keyof typeof VERIFICATION_METHOD]

export default {
  _axiosErrorHandler(res: AxiosError): never {
    const data = res.response?.data as
      | {
          err?: string
          clientMessage?: string
          clientTitle?: string
          code?: string
        }
      | undefined
    const message =
      data?.clientMessage ??
      data?.err ??
      res.message ??
      'An unexpected error occurred.'
    throw new NetworkError(message, {
      status: res.response?.status,
      serverMessage: data?.clientMessage ?? data?.err,
      clientMessage: data?.clientMessage,
      clientTitle: data?.clientTitle,
      code: data?.code,
    })
  },
  getBootstrappedFeatureFlags,
  authStatus,
  login,
  logout,
  checkRegister,
  getPastStudents,
  getOrCreateConversation,
  getDirectMessages,
  markConversationSeen,
  getUnreadDirectMessages,
  reportDirectMessage,
  getPastVolunteers,
  getNTHSChecklist,
  updateNTHSChecklistItemProgress,
  acceptNTHSRenewalPresidency,
  setShareInfoModalDismissed,
  getVolunteerPartner(partnerId: string) {
    return httpGetDeprecated<VolunteerPartnerOrgResponse>(
      `${AUTH_ROOT}/partner/volunteer?partnerId=${encodeURIComponent(
        partnerId
      )}`
    )
  },
  getStudentPartner(partnerKey: string) {
    return httpGetDeprecated<StudentPartnerOrgResponse>(
      `${AUTH_ROOT}/partner/student?partnerId=${encodeURIComponent(partnerKey)}`
    ).catch(this._axiosErrorHandler)
  },
  checkHealth() {
    return httpGetDeprecated<{ version: string }>(
      `${VERSION_ROOT}/version.json`
    )
  },
  async registerOpenVolunteer(data: VolunteerRegistrationData) {
    const config = await getAdditionalConfig('registerVolunteer')
    return httpPostDeprecated<NewVolunteerResponse>(
      `${AUTH_ROOT}/register/volunteer/open`,
      data,
      config
    )
  },
  async registerPartnerVolunteer(
    data: VolunteerRegistrationData & { volunteerPartnerOrg: string }
  ) {
    const config = await getAdditionalConfig('registerVolunteer')
    return httpPostDeprecated<NewVolunteerResponse>(
      `${AUTH_ROOT}/register/volunteer/partner`,
      data,
      config
    )
  },
  async registerStudent(data: StudentRegistrationData) {
    const config = await getAdditionalConfig('registerStudent')
    return httpPostDeprecated<NewUserResponse | ExistingUserResponse>(
      `${AUTH_ROOT}/register/student`,
      data,
      config
    )
  },
  async registerTeacher(data: TeacherAccountFormData) {
    const config = await getAdditionalConfig('registerTeacher')
    return httpPostDeprecated<NewUserResponse>(
      `${AUTH_ROOT}/register/teacher`,
      data,
      config
    )
  },
  async sendReset(data: { email: string }) {
    const config = await getAdditionalConfig('sendReset')
    return httpPostDeprecated<ResetPasswordResponse>(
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
    return httpPostDeprecated<void>(`${AUTH_ROOT}/reset/confirm`, data, config)
  },
  user() {
    return httpGetDeprecated<LegacyUserResponse>(`${API_ROOT}/user`)
  },
  async sendVerification(data: {
    sendTo: string
    verificationMethod: VerificationMethod
    verificationType?: VERIFICATION_TYPE | ''
    userId?: Uuid
    firstName?: string
  }) {
    const config = await getAdditionalConfig('sendVerification')
    return httpPostDeprecated<void>(`${API_ROOT}/verify/v2/send`, data, config)
  },
  confirmVerification(data: {
    sendTo: string
    verificationMethod: VerificationMethod
    verificationCode: string
    verificationType?: VERIFICATION_TYPE | ''
    forSignup?: boolean
    userId?: Uuid
  }) {
    return httpPostDeprecated<ConfirmVerificationResponse>(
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
    return httpPostDeprecated<{ message: string }>(
      `${CONTACT_API_ROOT}/send`,
      data
    )
  },
  setProfile(data: ProfileUpdate) {
    return httpPutDeprecated<void>(`${API_ROOT}/user`, data)
  },
  deletePhone() {
    return httpDeleteDeprecated<void>(`${API_ROOT}/user/phone`)
  },
  deleteAccount() {
    return httpDeleteDeprecated<void>(`${API_ROOT}/user`)
  },
  getVolunteersAvailability(data: string) {
    return httpGetDeprecated<AggregateAvailabilitiesResponse>(
      `${API_ROOT}/volunteers/availability/${data}`
    )
  },
  getVolunteerLastUpdated() {
    return httpGetDeprecated<LastHoursUpdatedResponse>(
      `${API_ROOT}/volunteers/hours-last-updated`
    )
  },
  getReferredBy(referralCode: string) {
    return httpGetDeprecated<UserByReferralCodeResponse>(
      `${REFERRAL_API_ROOT}/${referralCode}`
    )
  },
  async newSession(data: {
    sessionType: string // topic
    sessionSubTopic: string // subject
    docEditorVersion: number
    assignmentId?: string
    requestedVolunteerId?: string
    presessionSurvey?: PresessionSurveySubmission
  }) {
    try {
      return await httpPostDeprecated<{
        sessionId: Uuid
        session: CurrentSessionPublic
        isZwibserveSession: boolean
      }>(`${API_ROOT}/session/new`, data)
    } catch (err) {
      return this._axiosErrorHandler(err as AxiosError)
    }
  },
  async openSessionToAll(sessionId: string) {
    return httpPost<{
      session: CurrentSessionPublic
    }>(`${API_ROOT}/session/${sessionId}/open-to-all`, {})
  },
  async joinSession(data: { sessionId: Uuid; joinedFrom?: string }) {
    try {
      return await httpPostDeprecated<{
        session: CurrentSessionPublic
        isZwibserveSession: boolean
      }>(`${API_ROOT}/session/join`, data)
    } catch (err) {
      return this._axiosErrorHandler(err as AxiosError)
    }
  },
  async endSession(data: { sessionId: Uuid }) {
    try {
      return await httpPostDeprecated<{
        sessionId: Uuid
        session: CurrentSessionPublic
      }>(`${API_ROOT}/session/end`, data)
    } catch (err) {
      return this._axiosErrorHandler(err as AxiosError)
    }
  },
  async currentSession() {
    try {
      return await httpPostDeprecated<{
        sessionId: Uuid
        data: CurrentSessionPublic
      }>(`${API_ROOT}/session/current`, {})
    } catch (err) {
      return this._axiosErrorHandler(err as AxiosError)
    }
  },
  getRecapSessionForDms(data: { sessionId: Uuid }) {
    return httpPostDeprecated<CurrentSessionLookupResponse>(
      `${API_ROOT}/session/recap-dms`,
      data
    )
  },
  latestSession() {
    return httpPostDeprecated<LatestSessionLookupResponse>(
      `${API_ROOT}/session/latest`
    )
  },
  getSession(sessionId: Uuid) {
    return httpGetDeprecated<PublicSessionResponse>(
      `${API_ROOT}/session/${sessionId}`
    )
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
    return httpPostDeprecated<ReportMessageResponse>(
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

    return httpPutDeprecated<SessionImageUploadResponse>(
      `${API_ROOT}/session/${sessionId}/image`,
      formData
    )
  },
  async getAssignmentDocuments(assignmentId: Uuid) {
    return httpGetDeprecated<AssignmentDocumentsResponse>(
      `${API_ROOT}/assignment/${assignmentId}/documents`
    )
  },
  timedOutSession(sessionId: Uuid, data: { timeout: number }) {
    return httpPostDeprecated<void>(
      `${API_ROOT}/session/${sessionId}/timed-out`,
      data
    )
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

    return httpGetDeprecated<FilteredSessionsResponse>(
      `${API_ROOT}/sessions?${queryParams}`
    )
  },
  adminGetSession(sessionId: Uuid) {
    return httpGetDeprecated<AdminSessionViewResponse>(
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
    return httpPostDeprecated<void>(
      `${API_ROOT}/volunteers/review/${volunteerId}`,
      data
    )
  },
  adminGetVolunteersToReview(page: number) {
    return httpGetDeprecated<VolunteersToReviewResponse>(
      `${API_ROOT}/volunteers/review?page=${page}`
    )
  },
  adminGetSessionNotifications(sessionId: Uuid) {
    return httpGetDeprecated<SessionNotificationsResponse>(
      `${API_ROOT}/session/${sessionId}/notifications`
    )
  },
  adminGetSessionsToReview(page: number, studentFirstName: string) {
    return httpGetDeprecated<SessionReviewResponse>(
      `${API_ROOT}/session/review?page=${page}&studentFirstName=${studentFirstName}`
    )
  },
  adminUpdateSession(
    sessionId: Uuid,
    data: { reviewed: boolean; toReview: boolean }
  ) {
    return httpPutDeprecated<void>(`${API_ROOT}/session/${sessionId}`, data)
  },
  adminGetUser(userId: Uuid, page: number) {
    return httpGetDeprecated<UserForAdminDetailWithRoleContextPublic>(
      `${API_ROOT}/user/${userId}?page=${page}`
    )
  },
  adminUpdateUser(userId: Uuid, data: AdminUserUpdate) {
    return httpPutDeprecated<void>(`${API_ROOT}/user/${userId}`, data)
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

    return httpGetDeprecated<UsersForAdminResponse>(
      `${API_ROOT}/users?${queryParams}`
    )
  },
  adminGetIneligibleStudents(page: number) {
    return httpGetDeprecated<IneligibleStudentsResponse>(
      `${ELIGIBILITY_API_ROOT}/ineligible-students?page=${page}`
    )
  },
  adminGetSchool(schoolId: Uuid) {
    return httpGetDeprecated<AdminSchoolResponse>(
      `${ADMIN_ROOT}/school/${schoolId}`
    )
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
    return httpGetDeprecated<AdminSchoolsResponse>(
      `${ADMIN_ROOT}/schools?${queryParams}`
    )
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
    return httpPutDeprecated<void>(
      `${ELIGIBILITY_API_ROOT}/school/${schoolId}`,
      data
    )
  },
  adminUpdateSchoolApproval(data: { schoolId: Uuid; isApproved: boolean }) {
    return httpPostDeprecated<void>(
      `${ELIGIBILITY_API_ROOT}/school/approval`,
      data
    )
  },
  adminUpdateSchoolPartnerStatus(data: { schoolId: Uuid; isPartner: boolean }) {
    return httpPostDeprecated<void>(
      `${ELIGIBILITY_API_ROOT}/school/partner`,
      data
    )
  },
  adminGetPartnerSchools() {
    return httpGetDeprecated<PartnerSchool[]>(
      `${ADMIN_ROOT}/schools/partner-schools`
    )
  },
  adminUploadRosterStudents(data: FormData) {
    return httpPostDeprecated<RosterStudentsResponse>(
      `${ADMIN_ROOT}/roster-students`,
      data
    )
  },
  adminCleverRoster(districtId: string) {
    return httpPostDeprecated<CleverRosterResponse>(
      `${ADMIN_ROOT}/clever/roster`,
      {
        districtId,
      }
    )
  },
  adminCleverAddSchoolMapping(
    cleverSchoolId: string,
    upchieveSchoolId: string
  ) {
    return httpPostDeprecated<void>(`${ADMIN_ROOT}/clever/school`, {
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
    return httpGetDeprecated<SessionReportResponse>(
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
    return httpGetDeprecated<UsageReportResponse>(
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
    return httpGetDeprecated<TelecomReportResponse>(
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
    return httpGetDeprecated<ArrayBuffer>(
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
    return httpGetDeprecated<StudentPartnerOrgsResponse>(
      `${AUTH_ROOT}/partner/student-partners`
    )
  },
  adminGetVolunteerPartners() {
    return httpGetDeprecated<VolunteerPartnerOrgsResponse>(
      `${AUTH_ROOT}/partner/volunteer-partners`
    )
  },
  adminGetSponsorOrgs() {
    return httpGetDeprecated<SponsorOrgsResponse>(
      `${AUTH_ROOT}/partner/sponsor-orgs`
    )
  },
  adminGetZipCodes(zipCode: string) {
    return httpGetDeprecated<ZipCodeResponse>(
      `${ELIGIBILITY_API_ROOT}/zip-codes/${zipCode}`
    )
  },
  adminGetUserIdFromEmail(email: string) {
    return httpGetDeprecated<UserIdByEmailResponse>(
      `${API_ROOT}/user/email/${email}`
    )
  },
  adminNTHSAffiliateWithSchool(data: { chapterIds: string[] }) {
    return httpPostDeprecated<void>(
      `${ADMIN_ROOT}/nths/school-affiliation`,
      data
    )
  },
  getQuestions(data: { category: string }) {
    return httpPostDeprecated<QuestionsResponse>(
      `${API_ROOT}/training/questions`,
      data
    )
  },
  getQuizScore(data: { category: string; idAnswerMap: AnswerMap }) {
    return httpPostDeprecated<QuizScoreResponse>(
      `${API_ROOT}/training/score`,
      data
    )
  },
  getReviewMaterials(data: string) {
    return httpGetDeprecated<ReviewMaterialPublic[]>(
      `${API_ROOT}/training/review/${data}`
    )
  },
  getTrainingCourse(courseKey: UpchieveTrainingCourseKeyEnum) {
    return httpGetDeprecated<TrainingCourseResponse>(
      `${API_ROOT}/training/course/${courseKey}`
    )
  },
  recordTrainingCourseProgress(
    courseKey: UpchieveTrainingCourseKeyEnum,
    materialKey: string
  ) {
    return httpPostDeprecated<UserTrainingCourseProgressUpdatePublic>(
      `${API_ROOT}/training/course/${courseKey}/progress`,
      {
        materialKey,
      }
    )
  },
  updateSchedule(data: { availability: Availability; tz: string }) {
    return httpPostDeprecated<SaveCalendarResponse>(
      `${API_ROOT}/calendar/save`,
      data
    )
  },
  getWaitTimes() {
    return httpGetDeprecated<WaitTimeHeatMapResponse>(
      `${API_ROOT}/stats/volunteer/heatmap`
    )
  },
  getVolunteerFacingStats() {
    return httpGet<{
      ongoingSessions: number
      studentsOnline?: number // Remove after merge and make the below non-optional
      studentsServedThisYear?: number
    }>(`${API_ROOT}/stats/volunteer`)
  },
  joinVolunteerQueue() {
    return httpPost<void>(`${API_ROOT}/volunteers/queue/join`)
  },
  leaveVolunteerQueue() {
    return httpPost<void>(`${API_ROOT}/volunteers/queue/leave`)
  },
  getVolunteerQueueStatus() {
    return httpGet<{
      isInQueue: boolean
      // ISO date string: when the coach last joined the queue; null when not in it
      inQueueSince: string | null
    }>(`${API_ROOT}/volunteers/queue`)
  },
  searchSchool({ query }: { query: string }) {
    return httpGetDeprecated<SchoolSearchResponse>(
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
    return httpPostDeprecated<CheckEligibilityPublic>(
      `${ELIGIBILITY_API_ROOT}/check`,
      {
        email,
        gradeLevel,
        referredByCode,
        schoolId,
        zipCode,
      }
    ).catch(this._axiosErrorHandler)
  },
  checkTeacherEligibility({ schoolId }: { schoolId: string }) {
    const queryParams = toQueryString({ schoolId })
    return httpGetDeprecated<IsEligibleResponse>(
      `${ELIGIBILITY_API_ROOT}/check/teacher?${queryParams}`
    )
  },
  checkIpAddress() {
    return httpGetDeprecated<void>(`${ELIGIBILITY_API_ROOT}/ip-check`)
  },
  checkIfMessageIsClean(data: CheckMessageRequest) {
    return httpPostDeprecated<ModerateMessageResponse>(
      `${API_ROOT}/moderate/message`,
      data
    )
  },
  checkIfVideoFrameIsClean(data: FormData) {
    return httpPostDeprecated<void>(`${API_ROOT}/moderate/video-frame`, data)
  },
  checkReference(referenceId: Uuid) {
    return httpGetDeprecated<void>(`${REFERENCE_API_ROOT}/${referenceId}`)
  },
  saveReferenceForm(referenceId: Uuid, data: ReferenceFormData) {
    return httpPostDeprecated<void>(
      `${REFERENCE_API_ROOT}/${referenceId}/submit`,
      data
    )
  },
  uploadVolunteerPhoto(file: File | Blob) {
    const formData = new FormData()
    formData.append('file', file)
    return httpPutDeprecated<VolunteerPhotoUploadResponse>(
      `${API_ROOT}/user/volunteer-approval/photo`,
      formData
    )
  },
  addBackgroundInfo(data: BackgroundInfoData) {
    return httpPostDeprecated<void>(
      `${API_ROOT}/user/volunteer-approval/background-information`,
      data
    )
  },
  submitSurvey(survey: SurveySubmissionPayload) {
    return httpPostDeprecated<void>(`${API_ROOT}/survey/save`, survey)
  },
  getSurveyById(surveyId: number) {
    return httpGetDeprecated<SurveyDefinitionResponse>(
      `${API_ROOT}/surveys/${surveyId}`
    )
  },
  getPresessionSurvey(subjectName: string) {
    return httpGetDeprecated<SurveyQueryResponsePublic>(
      `${API_ROOT}/survey/presession?subject=${subjectName}`
    )
  },
  getPresessionSurveyResponse(sessionId: Uuid) {
    return httpGetDeprecated<VolunteerContextResponsePublic>(
      `${API_ROOT}/survey/presession/response/${sessionId}`
    )
  },
  getPostsessionSurvey(
    subjectName: string,
    sessionId: Uuid,
    role: SessionUserRole
  ) {
    return httpGetDeprecated<SurveyDefinitionResponse>(
      `${API_ROOT}/survey/postsession?subject=${subjectName}&sessionId=${sessionId}&role=${role}`
    )
  },
  getPostsessionSurveyResponse(sessionId: Uuid, role: SessionUserRole) {
    return httpGetDeprecated<PostsessionSurveyResponsePublic[]>(
      `${API_ROOT}/survey/postsession/response?sessionId=${sessionId}&role=${role}`
    )
  },
  getImpactStudySurvey() {
    return httpGetDeprecated<SurveyQueryResponsePublic>(
      `${API_ROOT}/survey/impact-study`
    )
  },
  getUserProductFlags() {
    return httpGetDeprecated<UserProductFlagsResponse>(
      `${API_ROOT}/product-flags`
    )
  },
  updateFavoriteVolunteerStatus(
    volunteerId: Uuid,
    data: { isFavorite: boolean; sessionId?: Uuid }
  ) {
    return httpPostDeprecated<IsFavoriteVolunteerResponse>(
      `${API_ROOT}/students/favorite-volunteers/${volunteerId}`,
      data
    )
  },
  getRemainingFavoriteVolunteers() {
    return httpGetDeprecated<RemainingFavoriteAmountResponse>(
      `${API_ROOT}/students/remaining-favorite-volunteers`
    )
  },
  checkIsFavoriteVolunteer(volunteerId: Uuid) {
    return httpGetDeprecated<IsFavoriteVolunteerResponse>(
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
    return httpGetDeprecated<SessionHistoryResponse>(
      `${API_ROOT}/sessions/history${queryParams.length ? `?${queryParams}` : ''}`
    )
  },
  getTotalSessionHistory(filter: { studentId?: Uuid; volunteerId?: Uuid }) {
    const queryParams = toQueryString(filter)
    return httpGetDeprecated<SessionHistoryTotalResponse>(
      `${API_ROOT}/sessions/history/total${queryParams.length ? `?${queryParams}` : ''}`
    )
  },
  getVolunteerFirstSessionDate() {
    return httpGetDeprecated<FirstSessionDateResponse>(
      `${API_ROOT}/sessions/first-session-date`
    )
  },
  getSessionRecap(sessionId: Uuid) {
    return httpGetDeprecated<SessionRecapResponse>(
      `${API_ROOT}/sessions/${sessionId}/recap`
    )
  },
  getStudentSignupSources() {
    return httpGetDeprecated<StudentSignupSourceResponse>(
      `${ELIGIBILITY_API_ROOT}/signup-sources/students`
    )
  },
  adminGetActivePartnersForStudent(studentId: Uuid) {
    return httpGetDeprecated<ActivePartnerOrgsResponse>(
      `${API_ROOT}/students/partners/active?student=${studentId}`
    )
  },
  getSubjects() {
    return httpGetDeprecated<SubjectsResponse>(`${API_ROOT}/subjects`)
  },
  getIsSubjectValid(subject: string, topic: string) {
    return httpGetDeprecated<{ isValid: boolean }>(
      `${API_ROOT}/subjects/is-valid?subject=${subject}&topic=${topic}`
    )
  },
  getTrainingSubjects() {
    return httpGetDeprecated<TrainingResponse>(`${API_ROOT}/subjects/training`)
  },
  isSessionRecapEligible(
    sessionId: Uuid,
    data: { studentId: Uuid; volunteerId: Uuid }
  ) {
    return httpPostDeprecated<SessionRecapEligibilityResponse>(
      `${API_ROOT}/sessions/history/${sessionId}/eligible`,
      data
    )
  },
  getProgressReportForSession(sessionId: Uuid) {
    return httpGetDeprecated<ProgressReportPublic | 'OK'>(
      `${API_ROOT}/progress-reports/sessions/${sessionId}`
    )
  },
  getProgressReportsForSubject(subject: string, page: number) {
    return httpGetDeprecated<ProgressReportSessionPaginateResponse>(
      `${API_ROOT}/progress-reports/subjects/${subject}?page=${page}`
    )
  },
  getProgressReportSummariesForSubject(subject: string) {
    return httpGetDeprecated<ProgressReportSummaryPublic[]>(
      `${API_ROOT}/progress-reports/summaries/${subject}`
    )
  },
  getLatestProgressReportOverviewForSubject(subject: string) {
    return httpGetDeprecated<ProgressReportPublic | 'OK'>(
      `${API_ROOT}/progress-reports/summaries/${subject}/latest`
    )
  },
  updateProgressReportsReadStatus(reportIds: string[]) {
    return httpPostDeprecated<void>(`${API_ROOT}/progress-reports/read`, {
      reportIds,
    })
  },
  getUnreadProgressReports() {
    return httpGetDeprecated<ProgressReportOverviewSubjectStatPublic[]>(
      `${API_ROOT}/progress-reports/overview/stats`
    )
  },
  getLatestProgressReportOverviewSubject() {
    return httpGetDeprecated<string>(
      `${API_ROOT}/progress-reports/overview/latest/subject`
    )
  },
  getProgressReportSurvey() {
    return httpGetDeprecated<SurveyDefinitionResponse>(
      `${API_ROOT}/survey/progress-report`
    )
  },
  getProgressReportSurveyResponses(progressReportId: string) {
    return httpGetDeprecated<GetSimpleSurveyResponse>(
      `${API_ROOT}/survey/progress-report/${progressReportId}/response`
    )
  },
  getTeacherClasses() {
    return httpGetDeprecated<TeacherClassWithStudentsResponse>(
      `${API_ROOT}/teachers/classes`
    )
  },
  createTeacherClass(className: string, topicId: number | null) {
    return httpPostDeprecated<TeacherClassResponse>(
      `${API_ROOT}/teachers/class`,
      { className, topicId }
    )
  },
  getStudentsInTeacherClass(classId: Uuid) {
    return httpGetDeprecated<StudentsInTeacherClassResponse>(
      `${API_ROOT}/teachers/class/${classId}/students`
    )
  },
  getTeacherClassById(classId: Uuid) {
    return httpGetDeprecated<TeacherClassResponse>(
      `${API_ROOT}/teachers/class/${classId}`
    )
  },
  getStudentSessionDetails(studentId: Uuid) {
    return httpGetDeprecated<SessionDetailResponse>(
      `${API_ROOT}/sessions/student/${studentId}`
    )
  },
  getTopics() {
    return httpGetDeprecated<TopicsResponse>(`${API_ROOT}/topics`)
  },
  saveBigFutureEmailForStudy(email: string) {
    return httpPostDeprecated<void>(
      `${ELIGIBILITY_API_ROOT}/big-future/email`,
      {
        email,
      }
    )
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
    return httpPostDeprecated<StudentClassResponse>(
      `${API_PUBLIC_ROOT}/students/class`,
      { email, classCode, gradeLevel }
    )
  },
  async getAllMessagesForBotConversation(conversationId: Uuid) {
    try {
      return await httpGetDeprecated<TutorBotTranscriptPublic>(
        `${API_ROOT}/tutor-bot/conversations/${conversationId}`
      )
    } catch (err) {
      return this._axiosErrorHandler(err as AxiosError)
    }
  },
  getOrCreateTutorBotConversationWithMessagesBySessionId(sessionId: Uuid) {
    return httpPutDeprecated<TutorBotTranscriptPublic>(
      `${API_ROOT}/session/${sessionId}/tutor-bot-conversation`,
      {}
    )
  },
  async sendTutorBotMessage({
    userId,
    conversationId,
    message,
    senderUserType,
    sessionId,
    subjectName,
    snapshotBlob,
  }: TutorBotAddMessagePayload) {
    try {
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

      return await httpPostDeprecated<TutorBotAddMessageResponsePublic>(
        `${API_ROOT}/tutor-bot/conversations/${conversationId}/message`,
        form
      )
    } catch (err) {
      return this._axiosErrorHandler(err as AxiosError)
    }
  },
  getStudentClasses() {
    return httpGetDeprecated<ActiveStudentClassesResponse>(
      `${API_ROOT}/students/classes`
    )
  },
  getStudentAssignments() {
    return httpGetDeprecated<StudentAssignmentsResponse>(
      `${API_ROOT}/students/assignments`
    )
  },
  getAssignmentById(assignmentId: string) {
    return httpGetDeprecated<AssignmentResponse>(
      `${API_ROOT}/assignment/${assignmentId}`
    )
  },
  upsertAssignment(formData: FormData) {
    return httpPutDeprecated<TeacherUpsertAssignmentResponse>(
      `${API_ROOT}/teachers/assignment`,
      formData
    )
  },
  createAssignments(formData: FormData) {
    return httpPostDeprecated<TeacherCreateAssignmentsResponse>(
      `${API_ROOT}/teachers/assignments`,
      formData
    )
  },
  getAssignmentsByClassId(classId: string) {
    return httpGetDeprecated<TeacherAssignmentsResponse>(
      `${API_ROOT}/teachers/class/${classId}/assignments`
    )
  },
  getStudentAssignmentCompletion(assignmentId: Uuid) {
    return httpGetDeprecated<StudentAssignmentCompletionResponse>(
      `${API_ROOT}/assignment/${assignmentId}/students`
    )
  },
  getAssignmentForSession(sessionId: Uuid) {
    return httpGetDeprecated<StudentAssignmentResponse>(
      `${API_ROOT}/session/${sessionId}/assignment`
    )
  },
  deleteAssignment(assignmentId: Uuid) {
    return httpDeleteDeprecated<void>(`${API_ROOT}/assignment/${assignmentId}`)
  },
  updateTeacherClass({
    classData,
  }: {
    classData: { id: Uuid; className: string; topicId: number }
  }) {
    return httpPostDeprecated<UpdateTeacherClassResponse>(
      `${API_ROOT}/teachers/class/update`,
      classData
    )
  },
  deactivateTeacherClass(data: { id: Uuid }) {
    return httpPostDeprecated<UpdateTeacherClassResponse>(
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
    return httpDeleteDeprecated<RemovedStudentFromClassResponse>(
      `${API_ROOT}/teachers/class/${classId}/student/${studentId}/remove`
    )
  },
  getUserRewards(offset: number) {
    return httpGetDeprecated<UserRewardResponse>(
      `${API_ROOT}/rewards?offset=${offset}`
    )
  },
  getOrCreateSessionMeeting(sessionId: Uuid) {
    return httpPostDeprecated<SessionMeetingResponse>(
      `${API_ROOT}/sessions/${sessionId}/meeting`
    )
  },
  startSessionMeetingTranscription(sessionId: Uuid) {
    return httpPostDeprecated<StartTranscriptionResponse>(
      `${API_ROOT}/sessions/${sessionId}/meeting/start-transcription`
    )
  },
  startSessionRecording(sessionId: string) {
    return httpPostDeprecated<StartRecordingResponse>(
      `${API_ROOT}/sessions/${sessionId}/meeting/start-recording`
    )
  },
  addVolunteerRoleForStudent() {
    return httpPostDeprecated<void>(`${API_ROOT}/user/roles/volunteer`)
  },
  joinNThs() {
    return httpPost<void>(`${API_ROOT}/nths-groups/at-large/member`, {})
  },
  switchActiveRole(activeRole: 'student' | 'volunteer') {
    return httpPutDeprecated<SwitchActiveRoleResponse>(
      `${API_ROOT}/user/roles/active`,
      {
        activeRole,
      }
    )
  },
  getVolunteerPresence() {
    return httpGetDeprecated<VolunteerPresenceResponse>(
      `${API_ROOT}/volunteers/presence`,
      {}
    ).catch(this._axiosErrorHandler)
  },
  async upsertImpactStudyCampaign(campaign: ImpactStudyCampaign) {
    try {
      return await httpPostDeprecated<ImpactStudyEnrollmentResponse>(
        `${API_ROOT}/product-flags/impact-study-campaigns`,
        { campaign }
      )
    } catch (err) {
      //  TODO: Error handling and throwing will probably need to be centralized in the `http*` methods (httpGetDeprecated, httpPostDeprecated, etc.)
      return this._axiosErrorHandler(err as AxiosError)
    }
  },
  sendReferralText(phoneNumber: string) {
    return httpPostDeprecated<SendReferralLinkResponse>(
      `${API_ROOT}/send-referral-text`,
      {
        phoneNumber,
      }
    )
  },
  trackPresenceActive(clientUUID: string) {
    return httpPostDeprecated<void>(`${API_ROOT}/user/track-presence/active`, {
      clientUUID,
    })
  },
  trackPresencePassive(clientUUID: string) {
    return httpPostDeprecatedKeepAlive<void>(
      `${API_ROOT}/user/track-presence/passive`,
      {
        clientUUID,
      }
    )
  },
  completeGoogleSsoVolunteerSignup(data: {
    terms: boolean
    firstName: string
    lastName: string
    phone: string
    signupSourceId: number
    otherSignupSource?: string
  }) {
    return httpPutDeprecated<void>(
      `${API_ROOT}/user/volunteer/complete-sso-signup`,
      data
    )
  },
  getNTHSGroupsForUser() {
    return httpGetDeprecated<NTHSGroupsResponse>(
      `${API_ROOT}/nths-groups`,
      {}
    ).catch(this._axiosErrorHandler)
  },
  getNTHSGroupByCode(code: string) {
    return httpGetDeprecated<NTHSInviteCodeResponse>(
      `${API_PUBLIC_ROOT}/nths-groups/${code}`,
      {}
    ).catch(this._axiosErrorHandler)
  },
  updateNTHSGroupMember(
    groupId: string,
    userId: string,
    data: NTHSMemberUpdate
  ) {
    return httpPutDeprecated<void>(
      `${API_ROOT}/nths-groups/${groupId}/members/${userId}`,
      data
    ).catch(this._axiosErrorHandler)
  },
  leaveNthsChapter(groupId: string) {
    return httpDeleteDeprecated<void>(
      `${API_ROOT}/nths-groups/${groupId}/leave`,
      {}
    ).catch(this._axiosErrorHandler)
  },
  joinVolunteerToNTHSGroup({
    email,
    inviteCode,
  }: {
    email: string
    inviteCode: string
  }) {
    return httpPostDeprecated<NTHSJoinGroupResponse>(
      `${API_PUBLIC_ROOT}/nths-groups/join`,
      { email, inviteCode }
    )
  },
  createNTHSGroup(name: string) {
    return httpPostDeprecated<NTHSNewGroupResponse>(
      `${API_ROOT}/nths-groups/new`,
      { name }
    )
  },
  editNTHSGroup({ groupId, name }: { groupId: string; name: string }) {
    return httpPutDeprecated<NTHSGroupPublicResponse>(
      `${API_ROOT}/nths-groups/${groupId}`,
      { name }
    )
  },
  createActionForNTHSGroup(groupId: string, action: NTHSActionName) {
    return httpPostDeprecated<NTHSCreateActionResponse>(
      `${API_ROOT}/nths-groups/${groupId}/actions`,
      { action }
    )
  },
  submitSchoolAffiliation(groupId: string, advisorInfo: AdvisorInfo) {
    return httpPostDeprecated<NTHSSchoolAffiliationResponse>(
      `${API_ROOT}/nths-groups/${groupId}/submit-school-affiliation`,
      advisorInfo
    )
  },
  getNTHSApplicationEligibility() {
    return httpGetDeprecated<{
      eligible: boolean
      reasons?: string[]
      currentGradeName?: string
    }>(`${API_ROOT}/nths-application/eligibility`)
  },
  submitNTHSApplication(data: {
    schoolId?: string
    unlistedSchool?: NTHSUnlistedSchool
    gradeLevel: string
    responses: Record<string, string | boolean>
  }) {
    return httpPostDeprecated<NTHSCandidateApplicationResponse>(
      `${API_ROOT}/nths-application`,
      data
    )
  },
  async createTutorBotSession(data: TutorBotCreateConvoPayload) {
    try {
      return await httpPostDeprecated<TutorBotNewConversationPublic>(
        `${API_ROOT}/tutor-bot/conversations`,
        data
      )
    } catch (err) {
      return this._axiosErrorHandler(err as AxiosError)
    }
  },
  async updateTutorBotConversationWithSessionId(
    conversationId: Uuid,
    sessionId: Uuid
  ) {
    try {
      await httpPatchDeprecated<void>(
        `${API_ROOT}/tutor-bot/conversations/${conversationId}`,
        {
          sessionId,
        }
      )
    } catch (err) {
      return this._axiosErrorHandler(err as AxiosError)
    }
  },
  totpEnroll() {
    return httpPostDeprecated<{ qrUrl: string }>(
      `${API_ROOT}/totp/enroll`,
      {}
    ).catch(this._axiosErrorHandler)
  },
  totpVerify(token: string) {
    return httpPostDeprecated<{ verified: boolean }>(
      `${API_ROOT}/totp/verify`,
      {
        token,
      }
    ).catch(this._axiosErrorHandler)
  },
  updateSessionLastSeen(sessionId: Uuid, userId: Uuid) {
    return httpPostDeprecated<void>(
      `${API_ROOT}/session/${sessionId}/recap/${userId}/update-last-seen`,
      {}
    )
  },
  checkForUnreadDMs() {
    return httpGetDeprecated<UnreadDmsResponse>(
      `${API_ROOT}/sessions/unread-dms`
    )
  },
  async submitEssayReview(data: {
    subject: AsyncReviewSubject
    essay: string
    essayPurpose?: string
    essayPrompt?: string
    additionalContext?: string
    reviewReasons: string[]
    reviewEmail: string
  }) {
    try {
      return await httpPostDeprecated<{
        essayReview: {
          id: Uuid
          status: EssayReviewStatus
          submittedAt: DateString
        }
      }>(`${API_ROOT}/essay-reviews`, data)
    } catch (err) {
      return this._axiosErrorHandler(err as AxiosError)
    }
  },
  async adminGetEssayReviews() {
    try {
      return await httpGetDeprecated<{ essayReviews: EssayReviewSubmission[] }>(
        `${ADMIN_ROOT}/essay-reviews`
      )
    } catch (err) {
      return this._axiosErrorHandler(err as AxiosError)
    }
  },
  async getEssayReviewsForVolunteer() {
    try {
      return await httpGetDeprecated<{
        essayReviews: EssayReviewSubmissionForVolunteer[]
      }>(`${API_ROOT}/essay-reviews/list`)
    } catch (err) {
      return this._axiosErrorHandler(err as AxiosError)
    }
  },
  async getPendingAsyncReviewCount() {
    try {
      return await httpGetDeprecated<{ count: number }>(
        `${API_ROOT}/essay-reviews/count`
      )
    } catch (err) {
      return this._axiosErrorHandler(err as AxiosError)
    }
  },
  async submitVolunteerEssayReview(submissionId: string, review: string) {
    try {
      return await httpPostDeprecated<void>(
        `${API_ROOT}/essay-reviews/volunteer/${submissionId}/reviews`,
        { review }
      )
    } catch (err) {
      return this._axiosErrorHandler(err as AxiosError)
    }
  },
  async getEssayReviewEmailPreference() {
    try {
      return await httpGetDeprecated<{ optedIn: boolean }>(
        `${API_ROOT}/essay-reviews/volunteer/email-preference`
      )
    } catch (err) {
      return this._axiosErrorHandler(err as AxiosError)
    }
  },
  async updateEssayReviewEmailPreference(optedIn: boolean) {
    try {
      return await httpPostDeprecated<void>(
        `${API_ROOT}/essay-reviews/volunteer/email-preference`,
        { optedIn }
      )
    } catch (err) {
      return this._axiosErrorHandler(err as AxiosError)
    }
  },
  async adminGetEssayReview(submissionId: string) {
    try {
      return await httpGetDeprecated<{ essayReview: EssayReviewSubmission }>(
        `${ADMIN_ROOT}/essay-reviews/${submissionId}`
      )
    } catch (err) {
      return this._axiosErrorHandler(err as AxiosError)
    }
  },
  async adminUpdateEssayReview(
    submissionId: string,
    status: EssayReviewStatus
  ) {
    try {
      return await httpPostDeprecated<{ essayReview: EssayReviewSubmission }>(
        `${ADMIN_ROOT}/essay-reviews/${submissionId}`,
        { status }
      )
    } catch (err) {
      return this._axiosErrorHandler(err as AxiosError)
    }
  },
  async adminSendEssayReviews(submissionId: Uuid, finalReviews: string[]) {
    try {
      return await httpPostDeprecated<{ essayReview: EssayReviewSubmission }>(
        `${ADMIN_ROOT}/essay-reviews/${submissionId}/send`,
        { finalReviews }
      )
    } catch (err) {
      return this._axiosErrorHandler(err as AxiosError)
    }
  },
}
