import type { ISODateString, Uuid } from './shared'

export type TeacherClassForStudentPublic = {
  id: Uuid
  name: string
  active: boolean
  topicId?: number
  createdAt: ISODateString
}

export type TeacherClassPublic = {
  id: Uuid
  userId: Uuid
  name: string
  code: string
  active: boolean
  topicId?: number
  deactivatedOn?: ISODateString
  cleverId?: string
  totalStudents?: number
  createdAt: ISODateString
}

export type StudentUserProfilePublic = {
  id: Uuid
  userId: Uuid
  email: string
  firstName: string
  lastName: string
  gradeLevel?: string
  schoolId?: Uuid
  createdAt: ISODateString
}

export type TeacherClassWithStudentsPublic = TeacherClassPublic & {
  students: StudentUserProfilePublic[]
}

export type TeacherClassResponse = {
  teacherClass: TeacherClassPublic | undefined
}

export type UpdateTeacherClassResponse = {
  updatedClass: TeacherClassPublic | undefined
}

export type TeacherClassWithStudentsResponse = {
  teacherClasses: TeacherClassWithStudentsPublic[]
}

export type StudentsInTeacherClassResponse = {
  students: StudentUserProfilePublic[]
}

export type RemovedStudentFromClassResponse = {
  removedId: { studentId: Uuid; studentid: Uuid }[]
}

export type StudentClassResponse =
  | { teacherClass: TeacherClassPublic }
  | { isExistingStudent: boolean }

export type ActiveStudentClassesResponse = {
  classes: TeacherClassForStudentPublic[]
}
