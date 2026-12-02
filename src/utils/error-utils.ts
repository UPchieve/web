import { isNetworkError } from '@/services/NetworkService'

export function getResponseError(err: unknown): string | undefined {
  return isNetworkError(err) ? err.serverMessage : undefined
}
