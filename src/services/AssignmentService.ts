import { EVENTS } from '@/consts'
import AnalyticsService from '@/services/AnalyticsService'
import NetworkService, { isNetworkError } from '@/services/NetworkService'
import type { TeacherUpsertAssignmentResponse } from '@/types/assignments'

type AssignmentData = {
  id?: string
  description: string
  title: string
  numberOfSessions: number
  minDurationInMinutes: number
  dueDate: Date
  startDate: Date
  isRequired: boolean
  subjectId: number
}

type UpsertErrorBody = Pick<
  TeacherUpsertAssignmentResponse,
  'moderationInfractions' | 'imageModerationInfractions'
> & { assignment?: { id: string } }

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((s) => typeof s === 'string')
}

function isUpsertErrorBody(data: unknown): data is UpsertErrorBody {
  if (typeof data !== 'object' || data === null) return false
  if (
    'moderationInfractions' in data &&
    data.moderationInfractions !== undefined &&
    !isStringArray(data.moderationInfractions)
  )
    return false
  if (
    'imageModerationInfractions' in data &&
    data.imageModerationInfractions !== undefined &&
    (typeof data.imageModerationInfractions !== 'object' ||
      data.imageModerationInfractions === null ||
      !Object.values(data.imageModerationInfractions).every(isStringArray))
  )
    return false
  if ('assignment' in data && data.assignment !== undefined) {
    const { assignment } = data
    if (
      typeof assignment !== 'object' ||
      assignment === null ||
      !('id' in assignment) ||
      typeof assignment.id !== 'string'
    )
      return false
  }
  return true
}

type TeacherClass = { id: string }
type StudentId = string

export async function createAssignment(
  assignmentData: AssignmentData,
  selectedClasses: TeacherClass[],
  studentsToAdd?: StudentId[],
  files: File[] = []
) {
  const result = await upsertAssignment({
    assignmentData,
    selectedClasses,
    studentsToAdd,
    files,
    action: 'create',
  })

  if (!result.error) {
    AnalyticsService.captureEvent(EVENTS.ASSIGNMENT_CREATED, assignmentData)
  }

  return result
}

export async function editAssignment(
  assignmentData: AssignmentData,
  selectedClasses: TeacherClass[],
  studentsToAdd?: StudentId[],
  studentsToRemove?: StudentId[],
  files: File[] = []
) {
  const result = await upsertAssignment({
    assignmentData,
    selectedClasses,
    studentsToAdd,
    studentsToRemove,
    files,
    action: 'edit',
  })

  if (!result.error) {
    AnalyticsService.captureEvent(EVENTS.ASSIGNMENT_EDITED, assignmentData)
  }

  return result
}

async function upsertAssignment(options: {
  assignmentData: AssignmentData
  selectedClasses: TeacherClass[]
  studentsToAdd?: StudentId[]
  studentsToRemove?: StudentId[]
  files?: File[]
  action: 'create' | 'edit'
}) {
  const {
    assignmentData,
    selectedClasses,
    studentsToAdd,
    studentsToRemove,
    files,
    action,
  } = options

  if (!selectedClasses.length) {
    return {
      error: 'Must select at least one class',
    }
  }

  try {
    const classIds = selectedClasses.map((selectedClass) => selectedClass.id)

    const data = isAssignmentForSingleClass(classIds)
      ? await NetworkService.upsertAssignment(
          buildAssignmentFormDataForRequest(
            {
              ...assignmentData,
              classId: classIds[0],
              studentsToAdd,
              studentsToRemove,
            },
            files
          )
        )
      : await NetworkService.createAssignments(
          buildAssignmentFormDataForRequest(
            {
              ...assignmentData,
              classIds,
            },
            files
          )
        )

    const assignment = 'assignment' in data ? data.assignment : undefined
    const assignments = 'assignments' in data ? data.assignments : undefined
    return { assignments: assignments ?? [assignment] }
  } catch (err) {
    const errData =
      isNetworkError(err) && isUpsertErrorBody(err.responseData)
        ? err.responseData
        : undefined

    // If we created the assignment but then something failed (e.g. an
    // attached file was flagged), we have created the assignment, but want
    // to retry upsert for that newly created assignment.
    const savedAssignment = errData?.assignment

    if (errData?.moderationInfractions) {
      return {
        savedAssignment,
        error: formatModerationInfractionMessage(
          errData.moderationInfractions,
          assignmentData.title
        ),
      }
    }

    if (errData?.imageModerationInfractions) {
      return {
        savedAssignment,
        error: formatModerationInfractionFileMessage(
          errData.imageModerationInfractions
        ),
      }
    }

    return {
      savedAssignment,
      error: `Unable to ${action} assignment`,
    }
  }
}

function isAssignmentForSingleClass(classes: string[]) {
  return classes.length === 1
}

function buildAssignmentFormDataForRequest(
  assignmentData: unknown,
  files?: File[]
) {
  const formData = new FormData()
  formData.append('assignmentData', JSON.stringify(assignmentData))

  if (files) {
    files.forEach((file) => {
      formData.append('files', file)
    })
  }

  return formData
}

function formatModerationInfractionMessage(
  infractions: string[],
  assignmentTitle: string
) {
  const moderationIssues = infractions
    .map((issueKey) => issueKey.replaceAll('_', ' '))
    .join(', ')

  return `The assignment "${assignmentTitle}" has a safety policy violation in the content. Please review your assignment content for: ${moderationIssues}`
}

function formatModerationInfractionFileMessage(fileNameToInfractionsMap: {
  [fileName: string]: string[]
}) {
  const fileNames = Object.keys(fileNameToInfractionsMap)
  const infractions = Object.values(fileNameToInfractionsMap)
    .flat()
    .map((i) => i.replaceAll('_', ' '))
    .join(', ')

  return `The files could not be attached to the assignment due to a safety policy violation in the content of the following files "${fileNames.join(', ')}". Please review your file content for: ${infractions}`
}
