import { ref, type ComputedRef, type Ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import AnalyticsService from '@/services/AnalyticsService'
import * as AssignmentService from '@/services/AssignmentService'
import NetworkService from '@/services/NetworkService'
import { EVENTS } from '@/consts'
import { useSubjectsStore } from '@/stores/subjects'
import { useAppModalStore } from '@/stores/app/modal'
import { getResponseError } from '@/utils/error-utils'
import { showToast } from '@/utils/toast'
import { dayjs } from '@/utils/time-utils'
import type {
  AssignmentPublic,
  StudentAssignmentSubmissionPublic,
} from '@upchieve/api-contracts/assignments'
import type { TeacherAssignmentPublic } from '@/types/assignments'
import type {
  TeacherClassPublic,
  TeacherClassWithStudentsPublic,
} from '@/types/teachers'
import type { useTeacherClassStudents } from '@/composables/useTeacherClassStudents'
import type { Uuid } from '@/types/shared'

type AssignmentWithCompletions = TeacherAssignmentPublic & {
  studentAssignments?: StudentAssignmentSubmissionPublic[]
}

type CreateAssignmentSubmission = {
  assignmentData: Parameters<typeof AssignmentService.createAssignment>[0]
  selectedClasses: Parameters<typeof AssignmentService.createAssignment>[1]
  studentsToAdd: Parameters<typeof AssignmentService.createAssignment>[2]
  files: Parameters<typeof AssignmentService.createAssignment>[3]
}

type EditAssignmentSubmission = {
  assignmentData: Parameters<typeof AssignmentService.editAssignment>[0]
  selectedClasses: Parameters<typeof AssignmentService.editAssignment>[1]
  studentsToAdd: Parameters<typeof AssignmentService.editAssignment>[2]
  studentsToRemove: Parameters<typeof AssignmentService.editAssignment>[3]
  selectedStudentIds: Uuid[]
  files: Parameters<typeof AssignmentService.editAssignment>[4]
}

export function useTeacherClassAssignments(
  classId: ComputedRef<Uuid>,
  classData: Ref<Partial<TeacherClassPublic>>,
  error: Ref<string | undefined>,
  classes: Ref<TeacherClassWithStudentsPublic[]>,
  unfilteredStudents: ReturnType<
    typeof useTeacherClassStudents
  >['unfilteredStudents']
) {
  const route = useRoute()
  const router = useRouter()
  const { topics } = storeToRefs(useSubjectsStore())
  const { show: showAppModal, hide: hideAppModal } = useAppModalStore()

  const assignments = ref<AssignmentWithCompletions[]>([])
  const toggledAssignmentId = ref<Uuid | null>('')
  const toggledAssignmentMenuId = ref<Uuid | null>('')

  function formatTimestamp(timestamp: AssignmentPublic['dueDate']) {
    return dayjs(timestamp).format('MM/DD/YYYY')
  }

  async function deleteAssignment(assignmentId: Uuid) {
    try {
      await NetworkService.deleteAssignment(assignmentId)
      toggledAssignmentMenuId.value = ''
      assignments.value = assignments.value.filter(
        (assignment) => assignment.id !== assignmentId
      )
    } catch (err) {
      error.value =
        getResponseError(err) ?? 'Unable to remove assignment from class.'
    }
  }

  function openRemoveAssignmentConfirmationModal(assignmentId: Uuid) {
    showAppModal({
      component: 'RemoveAssignmentConfirmationModal',
      data: {
        showTemplateButtons: false,
        deleteAssignment,
        assignmentId,
      },
    })
    toggledAssignmentMenuId.value = ''
  }

  async function getStudentAssignmentCompletions() {
    try {
      assignments.value = await Promise.all(
        assignments.value.map(async (assignment) => {
          const { studentAssignments } =
            await NetworkService.getStudentAssignmentCompletion(assignment.id)
          return { ...assignment, studentAssignments }
        })
      )
    } catch (err) {
      showToast(
        getResponseError(err) ??
          'Unable to get assignment completion data. Please refresh the page and try again.',
        true
      )
    }
  }

  async function getAssignments() {
    try {
      const { assignments: classAssignments } =
        await NetworkService.getAssignmentsByClassId(classId.value)
      assignments.value = classAssignments
    } catch (err) {
      showToast(
        getResponseError(err) ??
          'Unable to get assignments. Please refresh the page and try again.',
        true
      )
    }

    await getStudentAssignmentCompletions()
  }

  function viewAssignment(assignmentId: Uuid) {
    router.push(
      `/dashboard/teacher/class/${classData.value.id}/assignments/${assignmentId}`
    )
  }

  function toggleStudentCompletion(assignmentId: Uuid) {
    if (toggledAssignmentId.value === assignmentId) {
      toggledAssignmentId.value = null
    } else {
      toggledAssignmentId.value = assignmentId
    }
  }

  function toggleAssignmentMenu(assignmentId: Uuid) {
    if (toggledAssignmentMenuId.value === assignmentId) {
      toggledAssignmentMenuId.value = null
    } else {
      toggledAssignmentMenuId.value = assignmentId
    }
  }

  function openCreateAssignmentModal() {
    AnalyticsService.captureEvent(EVENTS.ASSIGNMENT_OPEN_CREATE_MODAL)
    showAppModal({
      component: 'CreateAndEditAssignmentModal',
      data: {
        onAssignmentCreated: handleCreateAssignment,
        classes: classes.value,
        currentClass: classData.value,
        classStudents: unfilteredStudents.value,
        topics: topics.value,
      },
    })
  }

  function openEditAssignmentModal(assignment: AssignmentWithCompletions) {
    AnalyticsService.captureEvent(EVENTS.TEACHER_CLICKED_EDIT_ASSIGNMENT, {
      isGettingStartedAssignment: assignment.isGettingStartedAssignment,
    })
    showAppModal({
      component: 'CreateAndEditAssignmentModal',
      data: {
        onAssignmentEdited: handleEditAssignment,
        classes: classes.value,
        currentClass: classData.value,
        classStudents: unfilteredStudents.value,
        topics: topics.value,
        assignment: assignment,
      },
    })
  }

  async function handleCreateAssignment({
    assignmentData,
    selectedClasses,
    studentsToAdd,
    files,
  }: CreateAssignmentSubmission) {
    try {
      const result = await AssignmentService.createAssignment(
        assignmentData,
        selectedClasses,
        studentsToAdd,
        files
      )

      if (result.error) {
        showToast(result.error, true)
        // Let the modal stay open and retry against the assignment that was
        // already saved, if any.
        return { savedAssignment: result.savedAssignment }
      }

      const newAssignmentForThisClass = result.assignments!.find(
        (a) => a!.classId === classData.value.id
      )
      if (newAssignmentForThisClass) {
        assignments.value.push({
          ...newAssignmentForThisClass,
          studentIds: studentsToAdd,
        })
      }

      await getStudentAssignmentCompletions()
      hideAppModal()

      if (!route.path.includes('assignments')) {
        router.push(
          `/dashboard/teacher/class/${classData.value.id}/assignments`
        )
      }
    } catch (err) {
      showToast(getResponseError(err) ?? 'Unable to create assignment', true)
    }
  }

  async function handleEditAssignment({
    assignmentData,
    selectedClasses,
    studentsToAdd,
    studentsToRemove,
    selectedStudentIds,
    files,
  }: EditAssignmentSubmission) {
    try {
      const result = await AssignmentService.editAssignment(
        assignmentData,
        selectedClasses,
        studentsToAdd,
        studentsToRemove,
        files
      )

      if (result.error) {
        showToast(result.error, true)
        return { savedAssignment: result.savedAssignment }
      }

      const editedAssignmentForThisClass = result.assignments!.find(
        (a) => a!.classId === classData.value.id
      )
      if (editedAssignmentForThisClass) {
        assignments.value = assignments.value.map((a) =>
          a.id === editedAssignmentForThisClass.id
            ? {
                ...editedAssignmentForThisClass,
                studentIds: selectedStudentIds,
              }
            : a
        )
      }

      await getStudentAssignmentCompletions()
      hideAppModal()
    } catch (err) {
      showToast(getResponseError(err) ?? 'Unable to edit assignment', true)
    }
  }

  return {
    openCreateAssignmentModal,
    openEditAssignmentModal,
    handleCreateAssignment,
    handleEditAssignment,
    assignments,
    toggledAssignmentId,
    toggledAssignmentMenuId,
    formatTimestamp,
    openRemoveAssignmentConfirmationModal,
    getAssignments,
    getStudentAssignmentCompletions,
    viewAssignment,
    toggleStudentCompletion,
    toggleAssignmentMenu,
    deleteAssignment,
  }
}
