import type { LoginResponse } from '@upchieve/api-contracts/auth'
import type { SsoProvider } from '@/services/SsoService'

export type AuthPayload = {
  email: string
  password: string
  linkPendingSso?: boolean
}

// TODO: move these to @upchieve/api-contracts once subway publishes them.
export type SsoLoginResponse = LoginResponse & {
  linkedProvider?: SsoProvider
}

export type PendingSsoLinkResponse = {
  provider: SsoProvider
  email: string
  redirect?: string
  expiresAt: string
  proof: 'password' | 'code' | 'none'
}

export type SsoLinkRequiredResponse = {
  err: string
  linkProvider: SsoProvider
}
