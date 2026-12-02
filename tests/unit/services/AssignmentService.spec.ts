import { describe, expect, test, vi } from 'vitest'
import NetworkService from '@/services/NetworkService'
import { createAssignment, editAssignment } from '@/services/AssignmentService'
import {
  networkErrorFromServer,
  networkFailure,
} from '../helpers/network-error'

type NetworkResponse<K extends keyof typeof NetworkService> = Awaited<
  ReturnType<(typeof NetworkService)[K]>
>

vi.mock('@/services/AnalyticsService')

const assignmentData = {
  title: 'Fractions',
  description: 'Practice',
  numberOfSessions: 2,
  minDurationInMinutes: 15,
  dueDate: new Date('2025-04-01T00:00:00.000Z'),
  startDate: new Date('2025-03-01T00:00:00.000Z'),
  isRequired: true,
  subjectId: 1,
}

describe('AssignmentService', () => {
  test('one class calls upsertAssignment and returns its assignment', async () => {
    const upsert = vi
      .spyOn(NetworkService, 'upsertAssignment')
      .mockResolvedValue({
        assignment: { id: 'a1' },
      } as NetworkResponse<'upsertAssignment'>)
    const create = vi
      .spyOn(NetworkService, 'createAssignments')
      .mockRejectedValue(new Error('unexpected'))

    const result = await createAssignment(assignmentData, [{ id: 'c1' }])

    expect(upsert).toHaveBeenCalledOnce()
    expect(create).not.toHaveBeenCalled()
    expect(result).toEqual({ assignments: [{ id: 'a1' }] })
  })

  test('several classes call createAssignments and return all assignments', async () => {
    const create = vi
      .spyOn(NetworkService, 'createAssignments')
      .mockResolvedValue({
        assignments: [{ id: 'a1' }, { id: 'a2' }],
      } as NetworkResponse<'createAssignments'>)
    const upsert = vi
      .spyOn(NetworkService, 'upsertAssignment')
      .mockRejectedValue(new Error('unexpected'))

    const result = await editAssignment(assignmentData, [
      { id: 'c1' },
      { id: 'c2' },
    ])

    expect(create).toHaveBeenCalledOnce()
    expect(upsert).not.toHaveBeenCalled()
    expect(result).toEqual({ assignments: [{ id: 'a1' }, { id: 'a2' }] })
  })

  test('no classes returns an error without a request', async () => {
    const upsert = vi
      .spyOn(NetworkService, 'upsertAssignment')
      .mockRejectedValue(new Error('unexpected'))
    const result = await createAssignment(assignmentData, [])
    expect(result).toEqual({ error: 'Must select at least one class' })
    expect(upsert).not.toHaveBeenCalled()
  })

  describe('when the request fails', () => {
    const saved = { id: 'saved-1' }

    test.each([
      [
        'moderationInfractions',
        { moderationInfractions: ['hate_speech'], assignment: saved },
        expect.stringContaining('hate speech'),
      ],
      [
        'imageModerationInfractions',
        {
          imageModerationInfractions: { 'a.png': ['nudity'] },
          assignment: saved,
        },
        expect.stringContaining('a.png'),
      ],
    ])(
      '%s returns the message and the saved assignment',
      async (_name, body, error) => {
        vi.spyOn(NetworkService, 'upsertAssignment').mockRejectedValue(
          networkErrorFromServer(400, body)
        )

        const result = await createAssignment(assignmentData, [{ id: 'c1' }])

        expect(result).toEqual({ savedAssignment: saved, error })
      }
    )

    test('several classes: createAssignments moderation body returns the message', async () => {
      vi.spyOn(NetworkService, 'createAssignments').mockRejectedValue(
        networkErrorFromServer(422, {
          moderationInfractions: ['hate_speech'],
          assignments: [saved],
        })
      )

      const result = await createAssignment(assignmentData, [
        { id: 'c1' },
        { id: 'c2' },
      ])

      expect(result).toEqual({
        savedAssignment: undefined,
        error: expect.stringContaining('hate speech'),
      })
    })

    test('a malformed body gives the generic error', async () => {
      vi.spyOn(NetworkService, 'upsertAssignment').mockRejectedValue(
        networkErrorFromServer(422, { moderationInfractions: 'x' })
      )

      const result = await createAssignment(assignmentData, [{ id: 'c1' }])

      expect(result).toEqual({
        savedAssignment: undefined,
        error: 'Unable to create assignment',
      })
    })

    test.each([
      [
        'moderationInfractions with a non-string',
        { moderationInfractions: ['a', 1] },
      ],
      [
        'moderationInfractions with a non-array',
        { moderationInfractions: 'x' },
      ],
      [
        'imageModerationInfractions as a number',
        { imageModerationInfractions: 5 },
      ],
      [
        'imageModerationInfractions as null',
        { imageModerationInfractions: null },
      ],
      [
        'imageModerationInfractions with a non-array value',
        { imageModerationInfractions: { 'a.png': 'nudity' } },
      ],
      [
        'imageModerationInfractions with one bad value among good',
        { imageModerationInfractions: { 'a.png': ['nudity'], 'b.png': 'x' } },
      ],
      ['assignment as a string', { assignment: 'a1' }],
      ['assignment as null', { assignment: null }],
      ['assignment without an id', { assignment: {} }],
      ['assignment with a numeric id', { assignment: { id: 5 } }],
    ])('a body with %s gives the generic error', async (_name, bad) => {
      vi.spyOn(NetworkService, 'upsertAssignment').mockRejectedValue(
        networkErrorFromServer(400, {
          moderationInfractions: ['hate_speech'],
          ...bad,
        })
      )

      const result = await createAssignment(assignmentData, [{ id: 'c1' }])

      expect(result).toEqual({
        savedAssignment: undefined,
        error: 'Unable to create assignment',
      })
    })

    test.each([
      ['null', null],
      ['a string', 'Bad Request'],
    ])('a %s body gives the generic error', async (_name, body) => {
      vi.spyOn(NetworkService, 'upsertAssignment').mockRejectedValue(
        networkErrorFromServer(400, body)
      )

      const result = await createAssignment(assignmentData, [{ id: 'c1' }])

      expect(result).toEqual({
        savedAssignment: undefined,
        error: 'Unable to create assignment',
      })
    })

    test('a failure without a response gives the generic error', async () => {
      vi.spyOn(NetworkService, 'upsertAssignment').mockRejectedValue(
        networkFailure()
      )

      const result = await createAssignment(assignmentData, [{ id: 'c1' }])

      expect(result).toEqual({
        savedAssignment: undefined,
        error: 'Unable to create assignment',
      })
    })

    test.each([
      ['createAssignment', createAssignment, 'Unable to create assignment'],
      ['editAssignment', editAssignment, 'Unable to edit assignment'],
    ] as const)(
      'a bare 500 from %s gives the generic error',
      async (_name, fn, error) => {
        vi.spyOn(NetworkService, 'upsertAssignment').mockRejectedValue(
          networkErrorFromServer(500, { err: 'boom' })
        )

        const result = await fn(assignmentData, [{ id: 'c1' }])

        expect(result).toEqual({ savedAssignment: undefined, error })
      }
    )
  })
})
