import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, inject, type ComputedRef } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'

import { useSubjectsStore } from '@/stores/subjects'
import { useAppModalStore } from '@/stores/app/modal'
import NetworkService from '@/services/NetworkService'
import * as AssignmentService from '@/services/AssignmentService'
import type {
  StudentUserProfilePublic,
  TeacherClassPublic,
  TeacherClassWithStudentsPublic,
} from '@/types/teachers'
import type { StudentAssignmentSubmissionPublic } from '@upchieve/api-contracts/assignments'
import type { TeacherAssignmentPublic } from '@/types/assignments'
import type { SubjectWithTopicPublic } from '@/types/subjects'
import type { SessionDetailPublic } from '@upchieve/api-contracts/sessions'
import {
  networkErrorFromServer,
  networkFailure,
} from '../../../helpers/network-error'
import type { PendingStudentPublic } from '@upchieve/api-contracts/teachers'
import ClassDetailsView from '@/views/DashboardView/TeacherDashboard/ClassDetailsView.vue'

const { toastCreate } = vi.hoisted(() => ({
  toastCreate: vi.fn(async () => ({ present: vi.fn() })),
}))

vi.mock('@/services/AnalyticsService')

vi.mock('@/services/AssignmentService', () => ({
  createAssignment: vi.fn(),
  editAssignment: vi.fn(),
}))

vi.mock('@ionic/vue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@ionic/vue')>()),
  toastController: { create: toastCreate },
}))

const STUDENTS_PATH = '/dashboard/teacher/class/class-id'
const ASSIGNMENTS_PATH = `${STUDENTS_PATH}/assignments`

const InjectingChild = defineComponent({
  setup() {
    const classData = inject<ComputedRef<TeacherClassPublic>>('classData')
    const assignments = inject<ComputedRef<unknown[]>>('assignments')
    return () => [
      h('p', { 'data-testid': 'child-class-name' }, classData?.value.name),
      h(
        'p',
        { 'data-testid': 'child-assignment-count' },
        String(assignments?.value.length)
      ),
    ]
  },
})

const PassThroughRoute = defineComponent(() => () => h(RouterView))

const createTestRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/dashboard',
        name: 'Dashboard',
        component: { template: '<div />' },
      },
      {
        path: '/dashboard/teacher',
        name: 'TeacherDashboard',
        component: PassThroughRoute,
        children: [
          {
            path: 'class/:classId',
            name: 'ClassDetailsView',
            component: ClassDetailsView,
            children: [
              {
                path: 'student/:studentId',
                name: 'StudentDetailsView',
                component: InjectingChild,
              },
            ],
          },
          {
            path: 'class/:classId/assignments',
            name: 'ClassAssignmentsView',
            component: ClassDetailsView,
            children: [
              {
                path: ':assignmentId',
                name: 'AssignmentView',
                component: { template: '<div />' },
              },
            ],
          },
        ],
      },
    ],
  })

type Overrides = {
  classData?: Partial<TeacherClassPublic>
  students?: StudentUserProfilePublic[]
  pendingStudents?: PendingStudentPublic[]
  sessionsByStudentId?: Record<string, SessionDetailPublic[]>
  assignments?: TeacherAssignmentPublic[]
  studentAssignments?: StudentAssignmentSubmissionPublic[]
}

const student = (
  id: string,
  firstName: string,
  lastName: string
): StudentUserProfilePublic => ({
  id,
  userId: id,
  email: `${id}@example.com`,
  firstName,
  lastName,
  createdAt: '2025-01-01T00:00:00.000Z',
})

const assignment: TeacherAssignmentPublic = {
  id: 'assignment-1',
  classId: 'class-id',
  title: 'Assignment 1',
  dueDate: '2024-09-30T12:00:00.000Z',
  isRequired: true,
  createdAt: '2024-09-01T00:00:00.000Z',
}

const submission = (
  submittedAt?: string
): StudentAssignmentSubmissionPublic => ({
  firstName: 'Student',
  lastName: 'UPchieve',
  first_name: 'Student',
  last_name: 'UPchieve',
  submittedAt,
  submitted_at: submittedAt,
})

const session = (
  name: string,
  day: string,
  endMinute: number
): SessionDetailPublic => ({
  id: `${name}-${day}`,
  firstName: 'Student',
  lastName: 'UPchieve',
  name,
  createdAt: `${day}T10:00:00.000Z`,
  endedAt: `${day}T10:${String(endMinute).padStart(2, '0')}:00.000Z`,
})

const subject = (
  id: number,
  name: string,
  topicName: string
): SubjectWithTopicPublic => ({
  id,
  name,
  displayName: name,
  displayOrder: id,
  active: true,
  topicId: id,
  topicName,
  topicDisplayName: topicName,
  topicDashboardOrder: id,
  isComputedUnlock: false,
})

type NetworkResponse<K extends keyof typeof NetworkService> = Awaited<
  ReturnType<(typeof NetworkService)[K]>
>

const mockNetwork = (overrides: Overrides = {}) => {
  const students = overrides.students ?? []
  vi.spyOn(NetworkService, 'getTeacherClassById').mockResolvedValue({
    teacherClass: {
      id: 'class-id',
      userId: 'user-id',
      name: 'Algebra 1',
      code: '4BNK46',
      active: true,
      topicId: 1,
      totalStudents: students.length,
      createdAt: '2025-01-01T00:00:00.000Z',
      ...overrides.classData,
    },
  } as NetworkResponse<'getTeacherClassById'>)
  vi.spyOn(NetworkService, 'getTeacherClasses').mockResolvedValue({
    teacherClasses: [] as TeacherClassWithStudentsPublic[],
  } as NetworkResponse<'getTeacherClasses'>)
  vi.spyOn(NetworkService, 'getStudentsInTeacherClass').mockResolvedValue({
    students,
    pendingStudents: overrides.pendingStudents,
  } as NetworkResponse<'getStudentsInTeacherClass'>)
  vi.spyOn(NetworkService, 'getStudentSessionDetails').mockImplementation(
    async (studentId: string) =>
      ({
        sessionDetails: overrides.sessionsByStudentId?.[studentId] ?? [],
      }) as NetworkResponse<'getStudentSessionDetails'>
  )
  vi.spyOn(NetworkService, 'getAssignmentsByClassId').mockResolvedValue({
    assignments: overrides.assignments ?? [],
  } as NetworkResponse<'getAssignmentsByClassId'>)
  vi.spyOn(NetworkService, 'getStudentAssignmentCompletion').mockResolvedValue({
    studentAssignments: overrides.studentAssignments ?? [],
  } as NetworkResponse<'getStudentAssignmentCompletion'>)
}

describe('ClassDetailsView', () => {
  let router: ReturnType<typeof createTestRouter>
  let wrappers: VueWrapper[] = []

  const mountView = async (
    overrides: Overrides = {},
    errorHandler?: () => void
  ) => {
    mockNetwork(overrides)
    return mountMocked(errorHandler)
  }

  const mountMocked = async (errorHandler?: () => void) => {
    const wrapper = mount(ClassDetailsView, {
      global: { plugins: [router], config: { errorHandler } },
    })
    wrappers.push(wrapper)
    await flushPromises()
    return wrapper
  }

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2025-03-15T12:00:00.000Z'))
    useSubjectsStore().topics = [
      { id: 1, name: 'Math', displayName: 'Math', iconLink: 'math.svg' },
      {
        id: 2,
        name: 'Science',
        displayName: 'Science',
        iconLink: 'science.svg',
      },
    ]
    useSubjectsStore().subjects = {
      algebraOne: subject(1, 'algebraOne', 'Math'),
      biology: subject(2, 'biology', 'Science'),
    }
    router = createTestRouter()
    await router.push(STUDENTS_PATH)
  })

  afterEach(() => {
    wrappers.forEach((wrapper) => wrapper.unmount())
    wrappers = []
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.mocked(AssignmentService.createAssignment).mockReset()
    vi.mocked(AssignmentService.editAssignment).mockReset()
    toastCreate.mockClear()
    useAppModalStore().hide()
  })

  const byId = (wrapper: VueWrapper, id: string) =>
    wrapper.find(`[data-testid="${id}"]`)
  const modal = () => useAppModalStore()
  const editAssignment = vi.mocked(AssignmentService.editAssignment)
  const createAssignment = vi.mocked(AssignmentService.createAssignment)

  describe('students tab', () => {
    test('shows the no students message when the class is empty', async () => {
      const wrapper = await mountView({ students: [] })

      expect(byId(wrapper, 'no-students-msg').exists()).toBe(true)
    })

    test('shows session stats for the class subject only', async () => {
      const wrapper = await mountView({
        students: [student('userId1', 'Student', 'UPchieve')],
        sessionsByStudentId: {
          userId1: [
            session('algebraOne', '2025-03-10', 20),
            session('algebraOne', '2025-03-12', 20),
            session('algebraOne', '2025-03-14', 23),
            session('biology', '2025-03-15', 50),
          ],
        },
      })

      const text = (id: string) => byId(wrapper, id).text()
      expect(text('student-num-sessions')).toBe('3')
      expect(text('student-time-tutored')).toBe('1 hr and 3 m')
      expect(text('student-last-session')).toBe('03/14/2025')
    })

    test('lists the latest session first and students without sessions last', async () => {
      const wrapper = await mountView({
        students: [
          student('none', 'No', 'Sessions'),
          student('older', 'Older', 'Student'),
          student('newer', 'Newer', 'Student'),
        ],
        sessionsByStudentId: {
          older: [session('algebraOne', '2025-03-10', 20)],
          newer: [session('algebraOne', '2025-03-14', 20)],
        },
      })

      const rows = wrapper.findAll('[data-testid="student-row"]')
      expect(rows.map((row) => row.text())).toEqual([
        expect.stringContaining('Newer Student'),
        expect.stringContaining('Older Student'),
        expect.stringContaining('No Sessions'),
      ])
    })

    test('shows pending students as rows that explain why and have no details button', async () => {
      const wrapper = await mountView({
        pendingStudents: [
          { id: 'pending-1', firstName: 'Ada', lastName: 'Lovelace' },
        ],
      })

      expect(byId(wrapper, 'no-students-msg').exists()).toBe(false)
      const pendingRows = wrapper.findAll('[data-testid="pending-student-row"]')
      expect(pendingRows.length).toBe(1)
      const cells = pendingRows[0].findAll('td')
      // Same columns as a linked student row, including the remove-menu column
      // that non-Clever classes have.
      expect(cells.length).toBe(6)
      expect(cells[0].text()).toBe('Ada Lovelace')
      expect(pendingRows[0].attributes('aria-label')).toContain(
        'sign in with Clever'
      )
      expect(pendingRows[0].find('.view-details-btn').exists()).toBe(false)
    })

    test('opens the student details route', async () => {
      const wrapper = await mountView({
        students: [student('userId1', 'Student', 'UPchieve')],
      })

      await byId(wrapper, 'view-details-btn-userId1').trigger('click')
      await flushPromises()

      expect(router.currentRoute.value.name).toBe('StudentDetailsView')
      expect(router.currentRoute.value.params.studentId).toBe('userId1')
    })

    const twoStudents = {
      students: [student('s1', 'Ada', 'One'), student('s2', 'Bo', 'Two')],
    }

    test('counts sessions in every subject when the class has no topic', async () => {
      const wrapper = await mountView({
        classData: { topicId: undefined },
        students: [student('s1', 'Ada', 'One')],
        sessionsByStudentId: {
          s1: [
            session('algebraOne', '2025-03-10', 20),
            session('biology', '2025-03-12', 20),
          ],
        },
      })

      expect(byId(wrapper, 'student-num-sessions').text()).toBe('2')
    })

    test('opens and closes a student menu from its button', async () => {
      const wrapper = await mountView(twoStudents)

      await byId(wrapper, 'student-menu-btn-s1').trigger('click')
      expect(byId(wrapper, 'remove-student-btn').exists()).toBe(true)

      await byId(wrapper, 'student-menu-btn-s1').trigger('click')
      expect(byId(wrapper, 'remove-student-btn').exists()).toBe(false)
    })

    test('closes the student menu when the page is clicked elsewhere', async () => {
      const wrapper = await mountView(twoStudents)
      await byId(wrapper, 'student-menu-btn-s1').trigger('click')

      await byId(wrapper, 'class-name').trigger('click')

      expect(byId(wrapper, 'remove-student-btn').exists()).toBe(false)
    })

    test('removes a student from the class and the table', async () => {
      const wrapper = await mountView(twoStudents)
      vi.spyOn(NetworkService, 'removeStudentFromClass').mockResolvedValue({
        removedId: [{ studentid: 's1' }],
      } as NetworkResponse<'removeStudentFromClass'>)
      await byId(wrapper, 'student-menu-btn-s1').trigger('click')

      await byId(wrapper, 'remove-student-btn').trigger('click')
      await flushPromises()

      expect(NetworkService.removeStudentFromClass).toHaveBeenCalledWith({
        studentId: 's1',
        classId: 'class-id',
      })
      const rows = wrapper.findAll('[data-testid="student-row"]')
      expect(rows).toHaveLength(1)
      expect(rows[0].text()).toContain('Bo Two')
    })
  })

  describe('tabs', () => {
    test('assignments tab leads to the assignments panel', async () => {
      const wrapper = await mountView()

      await byId(wrapper, 'assignments-tab').trigger('click')
      await flushPromises()

      expect(router.currentRoute.value.path).toBe(ASSIGNMENTS_PATH)
      expect(byId(wrapper, 'no-assignments').exists()).toBe(true)
      expect(byId(wrapper, 'no-students-msg').exists()).toBe(false)
    })

    test('students tab leads to the students panel', async () => {
      await router.push(ASSIGNMENTS_PATH)
      const wrapper = await mountView()

      await byId(wrapper, 'students-tab').trigger('click')
      await flushPromises()

      expect(router.currentRoute.value.path).toBe(STUDENTS_PATH)
      expect(byId(wrapper, 'no-students-msg').exists()).toBe(true)
      expect(byId(wrapper, 'no-assignments').exists()).toBe(false)
    })
  })

  describe('assignments tab', () => {
    beforeEach(async () => {
      await router.push(ASSIGNMENTS_PATH)
    })

    const withCompletions = {
      assignments: [assignment],
      studentAssignments: [submission('2024-09-23T20:31:44.156Z')],
    }

    test('shows the assignment title and due date', async () => {
      const wrapper = await mountView({ assignments: [assignment] })

      expect(byId(wrapper, 'assignment-title-assignment-1').text()).toBe(
        'Assignment 1'
      )
      expect(
        byId(wrapper, 'assignment-due-date-assignment-1').text()
      ).toContain('09/30/2024')
    })

    test('says no students are assigned when nobody has the assignment', async () => {
      const wrapper = await mountView({
        assignments: [assignment],
        studentAssignments: [],
      })

      expect(byId(wrapper, 'no-students-assigned').exists()).toBe(true)
      expect(byId(wrapper, 'student-completion').exists()).toBe(false)
    })

    test('shows how many assigned students submitted', async () => {
      const wrapper = await mountView({
        assignments: [assignment],
        studentAssignments: [
          submission(),
          submission('2024-09-23T20:31:44.156Z'),
        ],
      })

      expect(byId(wrapper, 'student-completion').text()).toContain('1/2')
    })

    test('toggles the student completion list', async () => {
      const wrapper = await mountView(withCompletions)
      expect(byId(wrapper, 'completion-list').exists()).toBe(false)

      await byId(wrapper, 'student-completion').trigger('click')
      expect(byId(wrapper, 'completion-list').exists()).toBe(true)

      await byId(wrapper, 'student-completion').trigger('click')
      expect(byId(wrapper, 'completion-list').exists()).toBe(false)
    })

    test('opens the assignment from its title', async () => {
      const wrapper = await mountView(withCompletions)

      await byId(wrapper, 'view-assignment-btn-assignment-1').trigger('click')
      await flushPromises()

      expect(router.currentRoute.value.path).toBe(
        `${ASSIGNMENTS_PATH}/assignment-1`
      )
    })

    test('deletes only after confirmation, then removes the card', async () => {
      const wrapper = await mountView(withCompletions)
      vi.spyOn(NetworkService, 'deleteAssignment').mockResolvedValue(undefined)
      await byId(wrapper, 'assignment-menu-btn-assignment-1').trigger('click')

      await byId(wrapper, 'delete-assignment-btn').trigger('click')

      expect(modal().component).toBe('RemoveAssignmentConfirmationModal')
      expect(modal().modalTemplateProps.assignmentId).toBe('assignment-1')
      expect(NetworkService.deleteAssignment).not.toHaveBeenCalled()

      await modal().modalTemplateProps.deleteAssignment('assignment-1')
      await flushPromises()

      expect(NetworkService.deleteAssignment).toHaveBeenCalledWith(
        'assignment-1'
      )
      expect(byId(wrapper, 'no-assignments').exists()).toBe(true)
    })

    test.each([
      ['getAssignmentsByClassId', 'Assignments failed'],
      ['getStudentAssignmentCompletion', 'Completion failed'],
    ] as const)('shows a danger toast when %s fails', async (method, err) => {
      mockNetwork({ assignments: [assignment] })
      vi.spyOn(NetworkService, method).mockRejectedValue(
        networkErrorFromServer(500, { err })
      )

      await mountMocked()

      expect(toastCreate).toHaveBeenCalledWith(
        expect.objectContaining({ color: 'danger', message: err })
      )
    })

    test('replaces the edited assignment and closes the modal', async () => {
      const wrapper = await mountView({ assignments: [assignment] })
      editAssignment.mockResolvedValue({
        assignments: [{ ...assignment, title: 'Renamed' }],
      } as Awaited<ReturnType<typeof AssignmentService.editAssignment>>)
      await byId(wrapper, 'assignment-menu-btn-assignment-1').trigger('click')
      await byId(wrapper, 'edit-assignment-btn').trigger('click')
      expect(modal().modalTemplateProps.assignment).toMatchObject({
        id: 'assignment-1',
      })

      const editInput = {
        assignmentData: { title: 'Renamed' },
        selectedClasses: [{ id: 'class-id' }],
        studentsToAdd: ['s1'],
        studentsToRemove: ['s2'],
        selectedStudentIds: ['s1'],
        files: [],
      }
      await modal().modalTemplateProps.onAssignmentEdited(editInput)
      await flushPromises()

      expect(editAssignment).toHaveBeenCalledWith(
        editInput.assignmentData,
        editInput.selectedClasses,
        editInput.studentsToAdd,
        editInput.studentsToRemove,
        editInput.files
      )
      expect(byId(wrapper, 'assignment-title-assignment-1').text()).toBe(
        'Renamed'
      )
      expect(modal().isShown).toBe(false)
    })
  })

  describe('class header', () => {
    test.each([
      [0, '0 students'],
      [1, '1 student'],
      [2, '2 students'],
    ])('shows %i students as "%s"', async (totalStudents, expected) => {
      const wrapper = await mountView({ classData: { totalStudents } })

      expect(byId(wrapper, 'student-count').text()).toBe(expected)
    })

    test('adds the pending count when the class has pending students', async () => {
      const wrapper = await mountView({
        classData: { totalStudents: 1 },
        pendingStudents: [
          { id: 'pending-1', firstName: 'Ada', lastName: 'Lovelace' },
          { id: 'pending-2', firstName: 'Grace', lastName: 'Hopper' },
          { id: 'pending-3', firstName: 'Alan', lastName: 'Turing' },
        ],
      })

      expect(byId(wrapper, 'student-count').text()).toBe('1 student, 3 pending')
    })

    test.each([
      ['header', 'class-code-btn'],
      ['empty students panel', 'get-code-btn'],
    ])('opens the class code modal from the %s', async (_name, testId) => {
      const wrapper = await mountView()

      await byId(wrapper, testId).trigger('click')

      expect(modal().component).toBe('TeacherClassCodeModal')
      expect(modal().modalTemplateProps.code).toBe('4BNK46')
    })

    test('shows the class name', async () => {
      const wrapper = await mountView()

      expect(byId(wrapper, 'class-name').text()).toBe('Algebra 1')
    })

    test('hides the class code button in the header for a Clever class', async () => {
      const wrapper = await mountView({ classData: { cleverId: 'clever-1' } })

      expect(byId(wrapper, 'class-code-btn').exists()).toBe(false)
    })

    test('shows the Clever empty message for a Clever class', async () => {
      const wrapper = await mountView({ classData: { cleverId: 'clever-1' } })

      expect(byId(wrapper, 'clever-empty-msg').exists()).toBe(true)
    })

    test('opens the edit class modal with the class and topics', async () => {
      const wrapper = await mountView()

      await byId(wrapper, 'edit-class-btn').trigger('click')

      expect(modal().component).toBe('EditTeacherClassModal')
      expect(modal().modalTemplateProps.classInfo).toMatchObject({
        id: 'class-id',
      })
      expect(modal().modalTemplateProps.topics).toHaveLength(2)
    })

    test('shows the updated class after the edit modal saves it', async () => {
      const wrapper = await mountView()
      vi.spyOn(NetworkService, 'updateTeacherClass').mockResolvedValue({
        updatedClass: { id: 'class-id', name: 'Algebra 2' },
      } as NetworkResponse<'updateTeacherClass'>)
      await byId(wrapper, 'edit-class-btn').trigger('click')

      const payload = {
        classData: { id: 'class-id', className: 'Algebra 2', topicId: 1 },
      }
      await modal().modalTemplateProps.updateTeacherClass(payload)
      await flushPromises()

      expect(NetworkService.updateTeacherClass).toHaveBeenCalledWith(payload)
      expect(byId(wrapper, 'class-name').text()).toBe('Algebra 2')
    })

    test('goes to the dashboard after the edit modal deactivates the class', async () => {
      const wrapper = await mountView()
      vi.spyOn(NetworkService, 'deactivateTeacherClass').mockResolvedValue(
        {} as NetworkResponse<'deactivateTeacherClass'>
      )
      await byId(wrapper, 'edit-class-btn').trigger('click')

      await modal().modalTemplateProps.deactivateTeacherClass({
        id: 'class-id',
      })
      await flushPromises()

      expect(NetworkService.deactivateTeacherClass).toHaveBeenCalledWith({
        id: 'class-id',
      })
      expect(router.currentRoute.value.path).toBe('/dashboard')
    })
  })

  describe('creating assignments', () => {
    const newAssignment = {
      ...assignment,
      id: 'assignment-2',
      title: 'Assignment 2',
    }
    const createInput = {
      assignmentData: { title: 'Assignment 2' },
      selectedClasses: [{ id: 'class-id' }],
      studentsToAdd: ['s1'],
      files: [],
    }

    test.each([
      ['students tab', STUDENTS_PATH, 'create-assignment-btn'],
      [
        'empty assignments tab',
        ASSIGNMENTS_PATH,
        'create-assignment-empty-btn',
      ],
    ])('opens the create modal from the %s', async (_name, path, testId) => {
      await router.push(path)
      const wrapper = await mountView({
        students: [student('s1', 'Ada', 'One')],
      })

      await byId(wrapper, testId).trigger('click')

      expect(modal().component).toBe('CreateAndEditAssignmentModal')
      expect(modal().modalTemplateProps.currentClass).toMatchObject({
        id: 'class-id',
      })
      expect(modal().modalTemplateProps.classStudents).toHaveLength(1)
    })

    test('adds the created assignment, closes the modal and opens the assignments tab', async () => {
      const wrapper = await mountView()
      createAssignment.mockResolvedValue({
        assignments: [newAssignment],
      } as Awaited<ReturnType<typeof AssignmentService.createAssignment>>)
      await byId(wrapper, 'create-assignment-btn').trigger('click')

      await modal().modalTemplateProps.onAssignmentCreated(createInput)
      await flushPromises()

      expect(createAssignment).toHaveBeenCalledWith(
        createInput.assignmentData,
        createInput.selectedClasses,
        createInput.studentsToAdd,
        createInput.files
      )
      expect(modal().isShown).toBe(false)
      expect(router.currentRoute.value.path).toBe(ASSIGNMENTS_PATH)
      expect(byId(wrapper, 'assignment-title-assignment-2').text()).toBe(
        'Assignment 2'
      )
    })

    test('keeps the modal open and returns the saved assignment when create fails', async () => {
      const wrapper = await mountView()
      createAssignment.mockResolvedValue({
        error: 'File too large',
        savedAssignment: { id: 'saved-1' },
      } as Awaited<ReturnType<typeof AssignmentService.createAssignment>>)
      await byId(wrapper, 'create-assignment-btn').trigger('click')

      const result =
        await modal().modalTemplateProps.onAssignmentCreated(createInput)

      expect(result).toEqual({ savedAssignment: { id: 'saved-1' } })
      expect(modal().isShown).toBe(true)
      expect(toastCreate).toHaveBeenCalledWith(
        expect.objectContaining({ color: 'danger', message: 'File too large' })
      )
    })
  })

  describe('when a request fails', () => {
    const networkError = networkFailure()

    test('keeps the page up with one toast when the class cannot be loaded', async () => {
      mockNetwork()
      vi.spyOn(NetworkService, 'getTeacherClassById').mockRejectedValue(
        networkError
      )

      const errorHandler = vi.fn()

      const wrapper = await mountMocked(errorHandler)

      expect(toastCreate).toHaveBeenCalledTimes(1)
      expect(toastCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          color: 'danger',
          message:
            'Unable to get class information. Please refresh the page and try again.',
        })
      )
      expect(errorHandler).not.toHaveBeenCalled()
      expect(byId(wrapper, 'class-name').exists()).toBe(true)
    })

    test('toasts the server error when the class cannot be loaded', async () => {
      mockNetwork()
      vi.spyOn(NetworkService, 'getTeacherClassById').mockRejectedValue(
        networkErrorFromServer(404, { err: 'No such class' })
      )

      await mountMocked()

      expect(toastCreate).toHaveBeenCalledWith(
        expect.objectContaining({ color: 'danger', message: 'No such class' })
      )
    })

    test('still shows assignments when the students cannot be loaded', async () => {
      mockNetwork({ assignments: [assignment] })
      vi.spyOn(NetworkService, 'getStudentsInTeacherClass').mockRejectedValue(
        networkError
      )

      const wrapper = await mountMocked()
      await router.push(ASSIGNMENTS_PATH)
      await flushPromises()

      expect(toastCreate).not.toHaveBeenCalled()
      expect(wrapper.text()).toContain('Assignment 1')
    })

    test('toasts once when the class does not exist', async () => {
      mockNetwork()
      vi.spyOn(NetworkService, 'getTeacherClassById').mockResolvedValue({
        teacherClass: undefined,
      } as unknown as NetworkResponse<'getTeacherClassById'>)

      const errorHandler = vi.fn()

      const wrapper = await mountMocked(errorHandler)

      expect(toastCreate).toHaveBeenCalledTimes(1)
      expect(errorHandler).not.toHaveBeenCalled()
      expect(byId(wrapper, 'class-name').exists()).toBe(true)
    })

    test.each([
      ['updateTeacherClass', { id: 'class-id' }],
      ['deactivateTeacherClass', 'class-id'],
    ] as const)(
      'resolves when %s fails without a response',
      async (action, arg) => {
        const wrapper = await mountView()
        vi.spyOn(NetworkService, action).mockRejectedValue(networkError)
        await byId(wrapper, 'edit-class-btn').trigger('click')

        await expect(
          modal().modalTemplateProps[action](arg as never)
        ).resolves.toBeUndefined()
      }
    )

    test('resolves when removing a student fails without a response', async () => {
      const errorHandler = vi.fn()
      const wrapper = await mountView(
        { students: [student('s1', 'Ada', 'One')] },
        errorHandler
      )
      vi.spyOn(NetworkService, 'removeStudentFromClass').mockRejectedValue(
        networkError
      )
      await byId(wrapper, 'student-menu-btn-s1').trigger('click')

      await byId(wrapper, 'remove-student-btn').trigger('click')
      await flushPromises()

      expect(errorHandler).not.toHaveBeenCalled()
      expect(wrapper.findAll('[data-testid="student-row"]')).toHaveLength(1)
    })

    test('resolves when deleting an assignment fails without a response', async () => {
      const wrapper = await mountView({ assignments: [assignment] })
      vi.spyOn(NetworkService, 'deleteAssignment').mockRejectedValue(
        networkError
      )
      await router.push(ASSIGNMENTS_PATH)
      await flushPromises()
      await byId(wrapper, 'assignment-menu-btn-assignment-1').trigger('click')
      await byId(wrapper, 'delete-assignment-btn').trigger('click')

      await expect(
        modal().modalTemplateProps.deleteAssignment('assignment-1')
      ).resolves.toBeUndefined()
    })

    test.each([[[]], [undefined]])(
      'alerts and keeps the row when removing a student returns removedId %j',
      async (removedId) => {
        const errorHandler = vi.fn()
        const wrapper = await mountView(
          { students: [student('s1', 'Ada', 'One')] },
          errorHandler
        )
        vi.spyOn(NetworkService, 'removeStudentFromClass').mockResolvedValue({
          removedId,
        } as unknown as NetworkResponse<'removeStudentFromClass'>)
        await byId(wrapper, 'student-menu-btn-s1').trigger('click')

        await byId(wrapper, 'remove-student-btn').trigger('click')
        await flushPromises()

        expect(modal().isShown).toBe(true)
        expect(errorHandler).not.toHaveBeenCalled()
        expect(wrapper.findAll('[data-testid="student-row"]')).toHaveLength(1)
      }
    )
  })

  test('gives child routes the class and its assignments', async () => {
    mockNetwork({ assignments: [assignment] })
    await router.push(`${STUDENTS_PATH}/student/s1`)
    const host = mount(PassThroughRoute, { global: { plugins: [router] } })
    wrappers.push(host)
    await flushPromises()

    expect(byId(host, 'child-class-name').text()).toBe('Algebra 1')
    expect(byId(host, 'child-assignment-count').text()).toBe('1')
  })
})
