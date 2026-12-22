import { computed, ref, type ComputedRef, type Ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import NetworkService from '@/services/NetworkService'
import ModalService from '@/services/ModalService'
import { useSubjectsStore } from '@/stores/subjects'
import { getResponseError } from '@/utils/error-utils'
import {
  dayjs,
  getCurrentSchoolYearStartDate,
  minutesToHoursAndMinutes,
} from '@/utils/time-utils'
import type {
  StudentUserProfilePublic,
  TeacherClassPublic,
} from '@/types/teachers'
import type { Uuid } from '@/types/shared'
import type { PendingStudentPublic } from '@upchieve/api-contracts/teachers'

type Filters = {
  topic: { name: string }
  sessionActivityFrom: string
  sessionActivityTo: string
}

type StudentSession = {
  name: string
  startedAt: Date
  endedAt: Date
}

type ClassStudent = StudentUserProfilePublic & {
  sessionDetails: StudentSession[]
}

const NO_SESSION_TEXT = 'Has not completed a session.'

export function useTeacherClassStudents(
  classId: ComputedRef<Uuid>,
  classData: Ref<Partial<TeacherClassPublic>>,
  error: Ref<string | undefined>
) {
  const router = useRouter()
  const subjectsStore = useSubjectsStore()
  const { topics, subjects } = storeToRefs(subjectsStore)

  const unfilteredStudents = ref<ClassStudent[]>([])
  const pendingStudents = ref<PendingStudentPublic[]>([])
  const filters = ref<Filters>({
    topic: {
      name: '',
    },
    sessionActivityFrom: getCurrentSchoolYearStartDate().format('YYYY-MM-DD'),
    sessionActivityTo: dayjs().format('YYYY-MM-DD'),
  })
  const subjectPlaceholder = ref('')
  const toggledStudentMenuId = ref<string | null>('')

  const students = computed(() => {
    const from = new Date(filters.value.sessionActivityFrom + 'T00:00:00Z')
    const to = new Date(filters.value.sessionActivityTo + 'T23:59:59')
    const filteredSubjectNames = Object.values(subjects.value)
      .filter((subject) =>
        filters.value.topic.name === 'other'
          ? true
          : subject.topicName === filters.value.topic.name
      )
      .map((subject) => subject.name)

    return unfilteredStudents.value
      .map((student) => {
        const filteredSessionDetails = student.sessionDetails.filter(
          (session) =>
            filteredSubjectNames.includes(session.name) &&
            session.startedAt >= from &&
            session.startedAt <= to
        )
        const minTutored = filteredSessionDetails.reduce(
          (acc, curr) =>
            acc +
            (curr.endedAt.getTime() - curr.startedAt.getTime()) / (1000 * 60),
          0
        )

        const timeTutored = minutesToHoursAndMinutes(
          minTutored,
          ({ hours, minutes }) => {
            return hours > 0
              ? `${hours} hr and ${Math.round(minutes)} m`
              : `${Math.round(minutes)} minutes`
          }
        ) as string

        const lastSessionDate = filteredSessionDetails.sort(
          (a, b) => b.endedAt.getTime() - a.endedAt.getTime()
        )[0]?.endedAt
        const lastSession = lastSessionDate
          ? dayjs(lastSessionDate).format('MM/DD/YYYY')
          : NO_SESSION_TEXT

        return {
          ...student,
          numSessions: filteredSessionDetails.length,
          timeTutored,
          lastSession,
        }
      })
      .sort((a, b) => {
        if (a.lastSession === NO_SESSION_TEXT) return 1
        if (b.lastSession === NO_SESSION_TEXT) return -1

        const dateA = dayjs(a.lastSession, 'MM/DD/YYYY')
        const dateB = dayjs(b.lastSession, 'MM/DD/YYYY')

        return dateB.diff(dateA)
      })
  })

  async function initSubjectFilter(topicId: number | undefined) {
    await subjectsStore.awaitTopics()
    if (topicId) {
      const topic = topics.value.find((t) => t.id === topicId)
      if (!topic) {
        throw new Error(`Topic ${topicId} not found`)
      }
      filters.value.topic.name = topic.name
      subjectPlaceholder.value = topic.displayName
    } else {
      filters.value.topic.name = 'other'
      subjectPlaceholder.value = 'All Subjects'
    }
  }

  async function getClassStudents() {
    try {
      const { students: classStudents, pendingStudents: pending } =
        await NetworkService.getStudentsInTeacherClass(classId.value)
      pendingStudents.value = pending ?? []
      unfilteredStudents.value = await Promise.all(
        classStudents.map(async (student) => {
          const { sessionDetails } =
            await NetworkService.getStudentSessionDetails(student.id)

          return {
            ...student,
            sessionDetails: sessionDetails.map((session) => ({
              name: session.name,
              startedAt: new Date(session.createdAt),
              endedAt: session.endedAt
                ? new Date(session.endedAt)
                : new Date(NaN),
            })),
          }
        })
      )
    } catch (err) {
      // TODO: There is no place where this error (and others) is shown.
      error.value =
        getResponseError(err) ??
        'Unable to load students. Please refresh the page and try again.'
    }
  }

  function viewStudentDetails(student: Pick<ClassStudent, 'id'>) {
    router.push(
      `/dashboard/teacher/class/${classData.value.id}/student/${student.id}`
    )
  }

  function openStudentMenu(student: Pick<ClassStudent, 'id'>) {
    if (toggledStudentMenuId.value === student.id) {
      toggledStudentMenuId.value = null
    } else {
      toggledStudentMenuId.value = student.id
    }
  }

  async function removeStudent(studentId: Uuid) {
    try {
      const { removedId } = await NetworkService.removeStudentFromClass({
        studentId,
        classId: classData.value.id as Uuid,
      })
      if (!removedId?.length) {
        ModalService.showAlert(
          'Error',
          'This student was unable to be removed from class.'
        )
        return
      }
      toggledStudentMenuId.value = ''
      unfilteredStudents.value = unfilteredStudents.value.filter(
        (student) => student.userId !== removedId[0].studentid
      )
    } catch (err) {
      error.value =
        getResponseError(err) ?? 'Unable to remove student from class.'
    }
  }

  return {
    unfilteredStudents,
    pendingStudents,
    filters,
    subjectPlaceholder,
    toggledStudentMenuId,
    students,
    initSubjectFilter,
    getClassStudents,
    viewStudentDetails,
    openStudentMenu,
    removeStudent,
  }
}
