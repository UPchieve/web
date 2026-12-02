type HttpErrorResponse = {
  status?: number
  data?: { err?: unknown }
}

export type HttpError = Error & { status?: number }

function hasResponseError(
  resp: unknown
): resp is HttpErrorResponse & { data: { err: NonNullable<unknown> } } {
  if (typeof resp !== 'object' || resp === null || !('data' in resp)) {
    return false
  }
  const data = resp.data
  return (
    typeof data === 'object' && data !== null && 'err' in data && !!data.err
  )
}

/**
 * Create an error object from an HTTP response
 */

// TODO: Utilize this method for all HTTP error responses.
// Not all response errors are wrapped in this method.
// With the switch to axios, `data` is no longer a field of the error response object.
// Returning just the response is okay - downstream has been updated to capture the
// error message/status appropriately.
export default function errorFromHttpResponse<T>(resp: T): T | HttpError {
  if (hasResponseError(resp)) {
    const err: HttpError = new Error(String(resp.data.err))
    err.status = resp.status
    return err
  }

  return resp
}
