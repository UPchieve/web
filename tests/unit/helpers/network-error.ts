import { vi } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'
import type { InternalAxiosRequestConfig } from 'axios'
import { toNetworkError } from '@/services/NetworkService'

export function axiosErrorWithBody(status: number, data: unknown): AxiosError {
  const config: InternalAxiosRequestConfig = { headers: new AxiosHeaders() }
  return new AxiosError(
    `Request failed with status code ${status}`,
    status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
    config,
    undefined,
    { status, statusText: '', data, headers: {}, config }
  )
}

export function axiosNetworkFailure(): AxiosError {
  return new AxiosError(
    'Network Error',
    AxiosError.ERR_NETWORK,
    { headers: new AxiosHeaders() },
    {}
  )
}

export function networkErrorFromServer(status: number, data: unknown) {
  return toNetworkError(axiosErrorWithBody(status, data))
}

export function networkFailure() {
  return toNetworkError(axiosNetworkFailure())
}

// Specs that vi.mock('@/services/NetworkService') get an automocked
// toNetworkError and isNetworkError; these variants use the real ones.
async function actualNetworkService() {
  return vi.importActual<typeof import('@/services/NetworkService')>(
    '@/services/NetworkService'
  )
}

export async function actualNetworkErrorFromServer(
  status: number,
  data: unknown
) {
  return (await actualNetworkService()).toNetworkError(
    axiosErrorWithBody(status, data)
  )
}

export async function actualNetworkFailure() {
  return (await actualNetworkService()).toNetworkError(axiosNetworkFailure())
}

export async function restoreIsNetworkError() {
  const { isNetworkError } = await import('@/services/NetworkService')
  if (!vi.isMockFunction(isNetworkError)) {
    throw new Error(
      "restoreIsNetworkError needs vi.mock('@/services/NetworkService')"
    )
  }
  vi.mocked(isNetworkError).mockImplementation(
    (await actualNetworkService()).isNetworkError
  )
}
