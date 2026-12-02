import { REFERENCE_STATUS, STATUS } from '@/constants/user'
import type { VolunteerPhotoUploadResponse as VolunteerPhotoUploadWireResponse } from '@upchieve/api-contracts/users'

export type {
  PrimaryUserRole,
  UserBanReason,
  UserBanType,
  UserRole,
  VolunteerStatus,
} from '@upchieve/api-contracts/shared'
export type {
  CertificationsPublic,
  LegacyUserPublic,
  LegacyUserResponse,
  PastSessionForAdminPublic,
  PostsessionSurveyRatingsMetricPublic,
  QuizInfoPublic,
  ReferenceContactInfoPublic,
  ReferencePublic,
  RoleContextPublic,
  SponsorshipPublic,
  SwitchActiveRoleResponse,
  UserAdminBackgroundPublic,
  UserForAdminDetailPublic,
  UserForAdminDetailWithRoleContextPublic,
  UserForAdminPublic,
  UserIdByEmailResponse,
  UserSessionStatsPublic,
  UsersForAdminResponse,
} from '@upchieve/api-contracts/users'

// httpPut rejects non-2xx, so the `{ error }` 400 body never reaches a resolved call.
export type VolunteerPhotoUploadResponse = Extract<
  VolunteerPhotoUploadWireResponse,
  { imageUrl: string }
>

export type SessionUserRole = 'student' | 'volunteer'

export type STATUS = (typeof STATUS)[keyof typeof STATUS]
export type REFERENCE_STATUS =
  (typeof REFERENCE_STATUS)[keyof typeof REFERENCE_STATUS]
