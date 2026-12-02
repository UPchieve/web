import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import SessionService from '@/services/SessionService'
import NetworkService, { axiosInstance } from '@/services/NetworkService'
import router from '@/router'
import {
  axiosErrorWithBody,
  networkErrorFromServer,
  networkFailure,
} from '../helpers/network-error'
import type { CurrentSessionPublic } from '@upchieve/api-contracts/sessions'

vi.mock('@/router', () => ({
  default: {
    replace: vi.fn(),
    push: vi.fn(),
    currentRoute: {
      value: { name: 'SessionView', params: { sessionId: 'session-1' } },
    },
  },
}))

const student = { id: 'student-1' }
const volunteer = { id: 'volunteer-1' }
const volunteerJoinedAt = '2026-09-28T15:00:00.000Z'
const afterJoin = '2026-09-28T15:01:00.000Z'

function endedSession(overrides: object) {
  return {
    id: 'session-1',
    type: 'math',
    subTopic: 'algebraOne',
    student,
    volunteer,
    volunteerJoinedAt,
    messages: [
      { user: student.id, createdAt: afterJoin },
      { user: volunteer.id, createdAt: afterJoin },
    ],
    ...overrides,
  }
}

describe('SessionService.leaveEndedSession', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.mocked(router.replace).mockReset()
    vi.spyOn(NetworkService, 'getRecapSessionForDms').mockImplementation(() => {
      throw new Error('getRecapSessionForDms called without a mock')
    })
    Object.assign(router.currentRoute.value, {
      name: 'SessionView',
      params: { sessionId: 'session-1' },
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  async function leaveAfterBackoff() {
    const done = SessionService.leaveEndedSession('session-1')
    await vi.runAllTimersAsync()
    await done
  }

  it.each([
    ['both sides spoke after the coach joined', '/feedback/session-1', {}],
    ['no coach joined', '/', { volunteer: null }],
  ])('when %s, replaces the route with %s', async (_, path, overrides) => {
    vi.mocked(NetworkService.getRecapSessionForDms).mockResolvedValue({
      sessionId: 'session-1',
      data: endedSession(overrides),
    } as Awaited<ReturnType<typeof NetworkService.getRecapSessionForDms>>)

    await SessionService.leaveEndedSession('session-1')

    expect(NetworkService.getRecapSessionForDms).toHaveBeenCalledWith({
      sessionId: 'session-1',
    })
    expect(router.replace).toHaveBeenCalledExactlyOnceWith(path)
  })

  it('falls back to the dashboard when the session cannot be fetched', async () => {
    vi.mocked(NetworkService.getRecapSessionForDms).mockRejectedValue(
      networkFailure()
    )

    await leaveAfterBackoff()

    expect(NetworkService.getRecapSessionForDms).toHaveBeenCalledTimes(3)
    expect(router.replace).toHaveBeenCalledExactlyOnceWith('/')
  })

  it.each([403, 404])('does not retry a %i', async (status) => {
    vi.mocked(NetworkService.getRecapSessionForDms).mockRejectedValue(
      networkErrorFromServer(status, { err: 'not allowed' })
    )

    await leaveAfterBackoff()

    expect(NetworkService.getRecapSessionForDms).toHaveBeenCalledOnce()
    expect(router.replace).toHaveBeenCalledExactlyOnceWith('/')
  })

  it('retries a server error', async () => {
    vi.mocked(NetworkService.getRecapSessionForDms)
      .mockRejectedValueOnce(networkErrorFromServer(500, { err: 'boom' }))
      .mockResolvedValueOnce({
        sessionId: 'session-1',
        data: endedSession({}),
      } as Awaited<ReturnType<typeof NetworkService.getRecapSessionForDms>>)

    await leaveAfterBackoff()

    expect(NetworkService.getRecapSessionForDms).toHaveBeenCalledTimes(2)
    expect(router.replace).toHaveBeenCalledExactlyOnceWith(
      '/feedback/session-1'
    )
  })

  it.each([
    ['the dashboard', { name: 'DashboardView', params: {} }],
    [
      "the same session's review",
      { name: 'FeedbackView', params: { sessionId: 'session-1' } },
    ],
    [
      "another session's page",
      { name: 'SessionView', params: { sessionId: 'session-2' } },
    ],
  ])('stays put when the user has already moved on to %s', async (_, route) => {
    vi.mocked(NetworkService.getRecapSessionForDms).mockResolvedValue({
      sessionId: 'session-1',
      data: endedSession({}),
    } as Awaited<ReturnType<typeof NetworkService.getRecapSessionForDms>>)
    Object.assign(router.currentRoute.value, route)

    await SessionService.leaveEndedSession('session-1')

    expect(router.replace).not.toHaveBeenCalled()
  })
})

describe('SessionService.getCurrentSession', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns the live session body as sessionData', async () => {
    const data = { type: 'math', subTopic: 'algebraOne', id: 's1' }
    vi.spyOn(NetworkService, 'currentSession').mockResolvedValue({
      sessionId: 's1',
      data,
    } as Awaited<ReturnType<typeof NetworkService.currentSession>>)

    expect(await SessionService.getCurrentSession()).toEqual({
      sessionData: data,
    })
  })
})

describe('SessionService.createOrJoinSession', () => {
  it('rejects with the server clientMessage when the subject check fails', async () => {
    vi.spyOn(axiosInstance, 'get').mockRejectedValue(
      axiosErrorWithBody(422, {
        err: 'subject: a,b is not a string',
        clientMessage: 'subject: a,b is not a string',
      })
    )

    await expect(
      SessionService.createOrJoinSession('math', 'algebraOne')
    ).rejects.toMatchObject({ clientMessage: 'subject: a,b is not a string' })
  })

  it('rejects without joining when the subject is not valid', async () => {
    vi.spyOn(NetworkService, 'getIsSubjectValid').mockResolvedValue({
      isValid: false,
    })
    const joinSession = vi.spyOn(NetworkService, 'joinSession')

    await expect(
      SessionService.createOrJoinSession('math', 'algebraOne', 'session-1')
    ).rejects.toThrow()
    expect(joinSession).not.toHaveBeenCalled()
  })

  it('continues to joinSession when the subject is valid', async () => {
    vi.spyOn(NetworkService, 'getIsSubjectValid').mockResolvedValue({
      isValid: true,
    })
    const joinedSession: CurrentSessionPublic = {
      _id: 'session-1',
      id: 'session-1',
      studentId: student.id,
      student: {
        _id: student.id,
        id: student.id,
        firstname: 'Sam',
        firstName: 'Sam',
      },
      messages: [],
      toolType: 'whiteboard',
      type: 'math',
      subTopic: 'algebraOne',
      createdAt: new Date(afterJoin).toISOString(),
    }
    const joinSession = vi
      .spyOn(NetworkService, 'joinSession')
      .mockResolvedValue({
        session: joinedSession,
        isZwibserveSession: false,
      })

    await SessionService.createOrJoinSession('math', 'algebraOne', 'session-1')

    expect(joinSession).toHaveBeenCalledWith({
      sessionId: 'session-1',
      joinedFrom: undefined,
    })
  })
})
