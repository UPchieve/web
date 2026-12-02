import { describe, expect, it, vi } from 'vitest'
import SessionView from '@/views/SessionView/index.vue'
import NetworkService from '@/services/NetworkService'
import { networkErrorFromServer } from '../../helpers/network-error'

vi.mock('@/socket', () => ({ socket: { emit: vi.fn(), on: vi.fn() } }))

type AssignmentForSession = Awaited<
  ReturnType<typeof NetworkService.getAssignmentForSession>
>
type AssignmentDocuments = Awaited<
  ReturnType<typeof NetworkService.getAssignmentDocuments>
>

const getSessionContext = (
  SessionView as unknown as {
    methods: { getSessionContext: (this: object) => Promise<void> }
  }
).methods.getSessionContext

function buildView() {
  return {
    isVolunteer: false,
    isLoadingSessionMetadata: false,
    session: { id: 'session-1', volunteerId: 'v1', studentId: 's1' },
    previousSessionCountWithStudent: 0,
    totalStudentSessions: 0,
    studentPresessionResponses: [] as unknown[],
    studentAssignment: undefined as unknown,
  }
}

describe('SessionView.getSessionContext', () => {
  it('sets the session assignment with its documents', async () => {
    vi.spyOn(NetworkService, 'getAssignmentForSession').mockResolvedValue({
      assignment: { id: 'a1' },
    } as AssignmentForSession)
    const getDocs = vi
      .spyOn(NetworkService, 'getAssignmentDocuments')
      .mockResolvedValue({
        assignmentDocuments: [{ name: 'doc.pdf' }],
      } as AssignmentDocuments)
    const view = buildView()

    await getSessionContext.call(view)

    expect(getDocs).toHaveBeenCalledWith('a1')
    expect(view.studentAssignment).toEqual({
      id: 'a1',
      docs: [{ name: 'doc.pdf' }],
    })
    expect(view.isLoadingSessionMetadata).toBe(false)
  })

  it('skips the documents call when the session has no assignment', async () => {
    vi.spyOn(NetworkService, 'getAssignmentForSession').mockResolvedValue({})
    const getDocs = vi
      .spyOn(NetworkService, 'getAssignmentDocuments')
      .mockRejectedValue(networkErrorFromServer(500, { err: 'unreachable' }))
    const view = { ...buildView(), studentAssignment: { id: 'previous' } }

    await getSessionContext.call(view)

    expect(getDocs).not.toHaveBeenCalled()
    expect(view.studentAssignment).toBeUndefined()
  })

  it.each(['getAssignmentForSession', 'getAssignmentDocuments'] as const)(
    'swallows a failure from %s and stops loading',
    async (method) => {
      vi.spyOn(NetworkService, 'getAssignmentForSession').mockResolvedValue({
        assignment: { id: 'a1' },
      } as AssignmentForSession)
      vi.spyOn(NetworkService, method).mockRejectedValue(
        networkErrorFromServer(500, { err: 'boom' })
      )
      const view = {
        ...buildView(),
        isLoadingSessionMetadata: true,
        studentAssignment: { id: 'previous' },
      }

      await getSessionContext.call(view)

      expect(view.studentAssignment).toEqual({ id: 'previous' })
      expect(view.isLoadingSessionMetadata).toBe(false)
    }
  )

  it('loads the presession answers and session count for a volunteer', async () => {
    const answer = {
      displayLabel: 'Goal',
      response: 'Pass the test',
      score: 1,
      displayOrder: 1,
      questionId: 1,
    }
    vi.spyOn(NetworkService, 'getTotalSessionHistory').mockResolvedValue({
      total: 4,
    })
    vi.spyOn(NetworkService, 'getPresessionSurveyResponse').mockResolvedValue({
      totalStudentSessions: 6,
      responses: [answer],
    })
    vi.spyOn(NetworkService, 'getAssignmentForSession').mockResolvedValue({})
    const view = { ...buildView(), isVolunteer: true }

    await getSessionContext.call(view)

    expect(view.previousSessionCountWithStudent).toBe(4)
    expect(view.totalStudentSessions).toBe(6)
    expect(view.studentPresessionResponses).toEqual([answer])
  })
})
