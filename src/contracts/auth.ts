import type { ISODateString, Uuid } from '@/types/shared'
import type { LegacyUserPublic, UserBanType, UserRole } from '@/types/users'

export type AuthStatusResponse = {
  authenticated: boolean
  isAdmin?: boolean
  totpVerified?: boolean
}

export type LoginResponse = {
  user: LegacyUserPublic
}

export type CheckCredentialResponse = {
  checked: boolean
}

export type AuthPayload = {
  email: string
  password: string
}

export type NewUserPublic = {
  id: string
  firstName: string
  email: string
  userType: 'student' | 'teacher'
  isAdmin: boolean
  proxyEmail?: string
}

export type NewUserResponse = {
  user: NewUserPublic
}

export type ExistingUserResponse = {
  user: { id: Uuid }
}

export type VolunteerContactInfoPublic = {
  id: Uuid
  email: string
  phone?: string
  firstName: string
  lastName: string
  volunteerPartnerOrg?: string
  approved?: boolean
}

export type NewVolunteerPublic = VolunteerContactInfoPublic & {
  deactivated: boolean
  testUser: boolean
  createdAt: ISODateString
  isAdmin: boolean
  smsConsent: boolean
  userType: UserRole
  banType?: UserBanType
  signupSourceId?: number
  otherSignupSource?: string
}

export type NewVolunteerResponse = {
  user: NewVolunteerPublic
}

export type ResetPasswordResponse = {
  msg: 'If an account with this email address exists then we will send a password reset email'
}

export type ConfirmVerificationResponse = {
  success: boolean
}

export type UserByReferralCodePublic = {
  id: Uuid
  firstName: string
}

export type UserByReferralCodeResponse = {
  user?: UserByReferralCodePublic
}
