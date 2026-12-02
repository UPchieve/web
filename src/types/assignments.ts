import type { Uuid, ISODateString } from './shared'

export type AssignmentPublic = {
  id: Uuid
  classId: Uuid
  description?: string
  dueDate?: ISODateString
  isRequired: boolean
  minDurationInMinutes?: number
  numberOfSessions?: number
  startDate?: ISODateString
  subjectId?: number
  title?: string
  isGettingStartedAssignment?: boolean
  createdAt: ISODateString
  subjectName?: string
}

export type TeacherAssignmentPublic = AssignmentPublic & {
  studentIds?: Uuid[]
}

// subway adds the snake_case fields because ClassDetailsView reads them.
export type StudentAssignmentSubmissionPublic = {
  firstName: string
  lastName: string
  submittedAt?: ISODateString
  first_name: string
  last_name: string
  submitted_at?: ISODateString
}

export type AssignmentDocumentPublic = {
  name: string
  url: string
}

export type StudentAssignmentPublic = {
  id: Uuid
  assignedAt: ISODateString
  classId?: Uuid
  className?: string
  description?: string
  title?: string
  numberOfSessions?: number
  minDurationInMinutes?: number
  isRequired: boolean
  dueDate?: ISODateString
  startDate?: ISODateString
  subjectId?: number
  subjectName?: string
  submittedAt?: ISODateString
  completedSessions?: StudentAssignmentSessionPublic[]
}

export type StudentAssignmentSessionPublic = {
  endedAt?: ISODateString
}

export type AssignmentResponse = {
  assignment?: AssignmentPublic
}

export type StudentAssignmentCompletionResponse = {
  studentAssignments: StudentAssignmentSubmissionPublic[]
}

export type AssignmentDocumentsResponse = {
  assignmentDocuments: AssignmentDocumentPublic[]
}

export type StudentAssignmentResponse = {
  assignment?: StudentAssignmentPublic
}

export type StudentAssignmentsResponse = {
  assignments: StudentAssignmentPublic[]
}

export type TeacherUpsertAssignmentResponse = {
  assignment?: TeacherAssignmentPublic & { isCreated: boolean }
  moderationInfractions?: string[]
  imageModerationInfractions?: Record<string, string[]>
}

export type TeacherCreateAssignmentsResponse = {
  assignments?: TeacherAssignmentPublic[]
  moderationInfractions?: string[]
  imageModerationInfractions?: Record<string, string[]>
}

export type TeacherAssignmentsResponse = {
  assignments: TeacherAssignmentPublic[]
}
