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
