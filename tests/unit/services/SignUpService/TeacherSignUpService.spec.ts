import { vi, beforeEach, describe, it, expect } from 'vitest'
import * as TeacherSignUpService from '@/services/SignUpService/TeacherSignUpService'
import { SignUpPage } from '@/services/SignUpService/types'
import NetworkService, { NetworkError } from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import type { SubmitButtonFormElement } from '@/services/SignUpService'

vi.mock('@/services/AnalyticsService')
vi.mock('@/services/NetworkService', { spy: true })

const mockedNetworkService = vi.mocked(NetworkService)

beforeEach(() => {
  vi.resetAllMocks()
})

describe('createAccount error reporting', () => {
  const accountData = {
    email: 'teacher@example.com',
    firstName: 'Taylor',
    lastName: 'Teacher',
    password: 'Password123',
    schoolId: 'school-1',
    signupSource: 'search',
  }

  async function submitAccount(data: typeof accountData) {
    const pageDetails = await TeacherSignUpService.getPageDetails({
      path: `/sign-up/teacher/${SignUpPage.account}`,
      fullPath: `/sign-up/teacher/${SignUpPage.account}`,
      query: {},
    } as any)
    const submitButton = pageDetails.rows
      .flatMap((row) => row?.elements ?? [])
      .find(
        (element): element is SubmitButtonFormElement<typeof data> =>
          element.element === 'button' && 'submitAction' in element
      )
    if (!submitButton) {
      throw new Error('Submit button not found')
    }
    return submitButton.submitAction(data)
  }

  it.each([
    [
      'a network error with status 403 and a blocked-domain code',
      0,
      new NetworkError('Email domain not allowed', {
        status: 403,
        code: 'BLOCKED_EMAIL_DOMAIN',
      }),
    ],
    [
      'a network error with status 403',
      1,
      new NetworkError('Forbidden', { status: 403 }),
    ],
  ])('reports %s to New Relic %i time(s)', async (_, expectedCalls, error) => {
    mockedNetworkService.registerTeacher.mockRejectedValue(error)
    const logError = vi
      .spyOn(LoggerService, 'noticeError')
      .mockImplementation(() => {})

    const response = await submitAccount(accountData)

    expect(response).toEqual([null, error.message])
    expect(logError).toHaveBeenCalledTimes(expectedCalls)
  })
})
