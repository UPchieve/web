import type { StudentsInTeacherClassResponse as BaseStudentsInTeacherClassResponse } from '@upchieve/api-contracts/teachers'

// TODO: move these to @upchieve/api-contracts once subway publishes them.
export type PendingStudentPublic = {
  id: string
  firstName: string
  lastName: string
}

export type StudentsInTeacherClassResponse =
  BaseStudentsInTeacherClassResponse & {
    pendingStudents?: PendingStudentPublic[]
  }
