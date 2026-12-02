import type { StudentAssignmentPublic } from '@upchieve/api-contracts/assignments'

export type StudentAssignment = Pick<
  StudentAssignmentPublic,
  'id' | 'dueDate' | 'submittedAt'
>

// A missing dueDate becomes an invalid date, which never passes the filter below.
const dueTime = (assignment: StudentAssignment) =>
  new Date(assignment.dueDate ?? NaN).getTime()

export function getIncompleteAssignments<T extends StudentAssignment>(
  assignments: T[]
): T[] {
  //Only get assignments with due dates after the current date and sorted by oldest due date
  const filteredAssignments = assignments.filter(
    (assignment) =>
      !assignment.submittedAt && dueTime(assignment) >= new Date().getTime()
  )

  filteredAssignments.sort((a, b) => dueTime(a) - dueTime(b))

  return filteredAssignments
}
