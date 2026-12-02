import { faker } from '@faker-js/faker'
import { describe, expect, test, vi } from 'vitest'
import { dayjs } from '@/utils/time-utils'
import { mount, VueWrapper, flushPromises } from '@vue/test-utils'

import router from '@/router'
import { useSubjectsStore } from '@/stores/subjects'
import { useUserStore } from '@/stores/user'
import NetworkService from '@/services/NetworkService'
import StudentClassesView from '@/views/StudentClassesView.vue'
import {
  networkErrorFromServer,
  networkFailure,
} from '../helpers/network-error'

type StudentAssignments = Awaited<
  ReturnType<typeof NetworkService.getStudentAssignments>
>

const noAssignments: StudentAssignments = { assignments: [] }

const DEFAULT_USER = {
  userType: 'student',
}
const SUBJECTS: { [subjectName: string]: any } = {
  prealgebra: {
    id: 1,
    name: 'prealgebra',
    displayName: 'Prealgebra',
    topicName: 'math',
    topicId: 1,
  },
  algebraOne: {
    id: 2,
    name: 'algebraOne',
    displayName: 'Algebra 1',
    topicName: 'math',
    topicId: 1,
  },
  algebraTwo: {
    id: 3,
    name: 'algebraTwo',
    displayName: 'Algebra 2',
    topicName: 'math',
    topicId: 1,
  },
}

function getWrapper(classId?: string) {
  useSubjectsStore().subjects = SUBJECTS
  useUserStore().setUser({ ...DEFAULT_USER })
  return mount(StudentClassesView, {
    props: { classId },
    global: {
      plugins: [router],
    },
  })
}

function getElements(wrapper: VueWrapper) {
  return {
    studentClasses: wrapper.findAll('[data-testid="class-select"] option'),
    noClassesContainer: wrapper.find('[data-testid="no-classes-container"]'),
    errorMessageContainer: wrapper.find(
      '[data-testid="error-message-container"]'
    ),
    currentAssignments: wrapper.findAll('[data-testid="current-assignments"]'),
    currentAssignmentsTitles: wrapper.findAll(
      '[data-testid="current-assignment-title"]'
    ),
    currentAssignmentsDueDates: wrapper.findAll(
      '[data-testid="current-assignment-due-date"]'
    ),
    pastAssignments: wrapper.findAll('[data-testid="past-assignments"]'),
    pastAssignmentsTitles: wrapper.findAll(
      '[data-testid="past-assignment-title"]'
    ),
    pastAssignmentsDueDates: wrapper.findAll(
      '[data-testid="past-assignment-due-date"]'
    ),
    pastAssignmentsStatuses: wrapper.findAll(
      '[data-testid="past-assignment-status"]'
    ),
    noAssignmentsContainer: wrapper.find(
      '[data-testid="no-assignments-container"]'
    ),
    startSessionButtons: wrapper.findAll(
      '[data-testid="start-session-button"]'
    ),
  }
}

function buildStudentClass({
  createdAt = new Date('2026-09-01'),
  name = faker.lorem.words(2),
} = {}) {
  return {
    id: faker.string.uuid(),
    active: true,
    name,
    topicId: 1,
    createdAt: createdAt.toISOString(),
  }
}

function buildStudentAssignment(
  classId: string,
  options: { dueDate?: Date; isCompleted?: boolean; startDate?: Date } = {}
) {
  options = {
    dueDate: faker.date.soon(),
    isCompleted: false,
    startDate: faker.date.recent(),
    ...options,
  }

  const subjectName = faker.helpers.arrayElement([
    'prealgebra',
    'algebraOne',
    'algebraTwo',
  ])
  return {
    id: faker.string.uuid(),
    classId,
    description: faker.lorem.sentences(5),
    dueDate: options.dueDate,
    isRequired: true,
    minDurationInMinutes: faker.number.int({ min: 10, max: 60 }),
    numberOfSessions: faker.number.int({ min: 1, max: 5 }),
    startDate: options.startDate,
    submittedAt: options.isCompleted ? faker.date.recent() : undefined,
    subjectId: subjectName ? SUBJECTS[subjectName].id : undefined,
    subjectName: subjectName,
    title: faker.lorem.words(3),
  }
}

describe('StudentClassesView', () => {
  test('shows a list of the student classes', async () => {
    const fakeClasses = [buildStudentClass(), buildStudentClass()]
    vi.spyOn(NetworkService, 'getStudentClasses').mockResolvedValue({
      classes: fakeClasses,
    })
    vi.spyOn(NetworkService, 'getStudentAssignments').mockResolvedValue({
      assignments: [],
    })
    vi.spyOn(NetworkService, 'getAssignmentDocuments').mockResolvedValue({
      assignmentDocuments: [],
    })

    const wrapper = getWrapper()
    await flushPromises()

    const { studentClasses } = getElements(wrapper)
    expect(studentClasses.length).toBe(fakeClasses.length + 1)

    const firstClass = studentClasses.find(
      (c) => c.text() === fakeClasses[0].name
    )
    expect(firstClass).toBeTruthy()
    const secondClass = studentClasses.find(
      (c) => c.text() === fakeClasses[1].name
    )
    expect(secondClass).toBeTruthy()
  })

  test('updates the URL to include the class id', async () => {
    const routerReplaceSpy = vi.spyOn(router, 'replace')
    const fakeClasses = [
      buildStudentClass({ name: 'Class A' }),
      buildStudentClass({ name: 'Class B' }),
      buildStudentClass({ name: 'Class C' }),
    ]
    vi.spyOn(NetworkService, 'getStudentClasses').mockResolvedValue({
      classes: fakeClasses,
    })
    vi.spyOn(NetworkService, 'getStudentAssignments').mockResolvedValue({
      assignments: [],
    })

    const wrapper = getWrapper()
    await flushPromises()
    expect(routerReplaceSpy).not.toHaveBeenCalled()

    const { studentClasses } = getElements(wrapper)

    await studentClasses[2].setValue()
    expect(routerReplaceSpy).toHaveBeenLastCalledWith(
      `/classes/${fakeClasses[1].id}`
    )

    await studentClasses[3].setValue()
    expect(routerReplaceSpy).toHaveBeenLastCalledWith(
      `/classes/${fakeClasses[2].id}`
    )

    await studentClasses[0].setValue()
    expect(routerReplaceSpy).toHaveBeenLastCalledWith('/classes')

    routerReplaceSpy.mockReset()
  })

  test('lists all classes, then each class newest first and by name', async () => {
    const older = buildStudentClass({ createdAt: new Date('2025-09-01') })
    const period10 = buildStudentClass({ name: 'Period 10' })
    const period2 = buildStudentClass({ name: 'Period 2' })
    vi.spyOn(NetworkService, 'getStudentClasses').mockResolvedValue({
      classes: [older, period10, period2],
    })
    vi.spyOn(NetworkService, 'getStudentAssignments').mockResolvedValue({
      assignments: [buildStudentAssignment(older.id)],
    } as StudentAssignments)
    vi.spyOn(NetworkService, 'getAssignmentDocuments').mockResolvedValue({
      assignmentDocuments: [],
    })

    const wrapper = getWrapper()
    await flushPromises()

    expect(getElements(wrapper).studentClasses.map((c) => c.text())).toEqual([
      'All classes',
      'Period 2',
      'Period 10',
      `${older.name} (open to-dos)`,
    ])

    const links = wrapper.findAll('aside a')
    expect(links.map((link) => link.attributes('href'))).toEqual([
      '/classes',
      `/classes/${period2.id}`,
      `/classes/${period10.id}`,
      `/classes/${older.id}`,
    ])
    expect(links[3].find('[role="img"]').attributes('aria-label')).toBe(
      '(open to-dos)'
    )
  })

  test('shows no classes yet if student has no classes', async () => {
    vi.spyOn(NetworkService, 'getStudentClasses').mockResolvedValue({
      classes: [],
    })
    vi.spyOn(NetworkService, 'getStudentAssignments').mockResolvedValue({
      assignments: [],
    })
    vi.spyOn(NetworkService, 'getAssignmentDocuments').mockResolvedValue({
      assignmentDocuments: [],
    })

    const wrapper = getWrapper()
    await flushPromises()

    const { noClassesContainer, studentClasses } = getElements(wrapper)
    expect(noClassesContainer).toBeTruthy()
    expect(studentClasses.length).toBe(0)
  })

  test('shows the server error when loading classes fails', async () => {
    const errorMessageContainerText = 'You got an error!'
    vi.spyOn(NetworkService, 'getStudentClasses').mockRejectedValue(
      networkErrorFromServer(500, { err: errorMessageContainerText })
    )
    vi.spyOn(NetworkService, 'getStudentAssignments').mockResolvedValue(
      noAssignments
    )

    const wrapper = getWrapper()
    await flushPromises()

    const { errorMessageContainer } = getElements(wrapper)
    expect(errorMessageContainer.element.innerHTML).toContain(
      errorMessageContainerText
    )
  })

  test('shows the server error when loading assignment documents fails', async () => {
    vi.spyOn(NetworkService, 'getStudentClasses').mockResolvedValue({
      classes: [buildStudentClass()],
    })
    vi.spyOn(NetworkService, 'getStudentAssignments').mockResolvedValue({
      assignments: [buildStudentAssignment('c1')],
    } as StudentAssignments)
    vi.spyOn(NetworkService, 'getAssignmentDocuments').mockRejectedValue(
      networkErrorFromServer(404, { err: 'No documents' })
    )

    const wrapper = getWrapper()
    await flushPromises()

    expect(getElements(wrapper).errorMessageContainer.text()).toContain(
      'No documents'
    )
  })

  test('shows a fallback error when the request gets no response', async () => {
    vi.spyOn(NetworkService, 'getStudentClasses').mockRejectedValue(
      networkFailure()
    )
    vi.spyOn(NetworkService, 'getStudentAssignments').mockResolvedValue(
      noAssignments
    )

    const wrapper = getWrapper()
    await flushPromises()

    expect(getElements(wrapper).errorMessageContainer.text()).toContain(
      'Unknown error'
    )
  })

  test('shows no assignments yet if student has no assignments for the class', async () => {
    vi.spyOn(NetworkService, 'getStudentClasses').mockResolvedValue({
      classes: [buildStudentClass()],
    })
    vi.spyOn(NetworkService, 'getStudentAssignments').mockResolvedValue({
      assignments: [],
    })
    vi.spyOn(NetworkService, 'getAssignmentDocuments').mockResolvedValue({
      assignmentDocuments: [],
    })

    const wrapper = getWrapper()
    await flushPromises()

    const { noAssignmentsContainer, currentAssignments, pastAssignments } =
      getElements(wrapper)
    expect(noAssignmentsContainer).toBeTruthy()
    expect(currentAssignments.length + pastAssignments.length).toBe(0)
  })

  test("shows each class's to-dos under its name, or only the picked class's", async () => {
    const class0 = buildStudentClass({ name: 'Class A' })
    const class1 = buildStudentClass({ name: 'Class B' })
    const class2 = buildStudentClass({ name: 'Class C' })
    const class0Assignments = [
      buildStudentAssignment(class0.id),
      buildStudentAssignment(class0.id),
      buildStudentAssignment(class0.id),
    ]
    const class1Assignments = [
      buildStudentAssignment(class1.id),
      buildStudentAssignment(class1.id),
    ]
    const class2Assignments = [
      buildStudentAssignment(class2.id),
      buildStudentAssignment(class2.id),
      buildStudentAssignment(class2.id),
      buildStudentAssignment(class2.id),
    ]

    vi.spyOn(NetworkService, 'getStudentClasses').mockResolvedValue({
      classes: [class0, class1, class2],
    })
    vi.spyOn(NetworkService, 'getStudentAssignments').mockResolvedValue({
      assignments: class0Assignments
        .concat(class1Assignments)
        .concat(class2Assignments),
    } as StudentAssignments)
    vi.spyOn(NetworkService, 'getAssignmentDocuments').mockResolvedValue({
      assignmentDocuments: [],
    })

    const allClasses = getWrapper()
    await flushPromises()
    expect(
      allClasses.findAll('[data-testid="class-name"]').map((h) => h.text())
    ).toEqual(['Class A', 'Class B', 'Class C'])
    expect(getElements(allClasses).currentAssignments.length).toBe(9)

    const classB = getWrapper(class1.id)
    await flushPromises()
    expect(
      classB.findAll('[data-testid="class-name"]').map((h) => h.text())
    ).toEqual(['Class B'])
    expect(getElements(classB).currentAssignments.length).toBe(
      class1Assignments.length
    )
  })

  test('shows the current assignments and the past assignments in different sections', async () => {
    const studentClass = buildStudentClass()
    const currentAssignment = buildStudentAssignment(studentClass.id, {
      dueDate: dayjs().endOf('day').toDate(),
      isCompleted: false,
      startDate: dayjs().subtract(7, 'days').toDate(),
    })
    const pastAssignment = buildStudentAssignment(studentClass.id, {
      dueDate: dayjs().subtract(1, 'day').toDate(),
      isCompleted: false,
      startDate: dayjs().subtract(7, 'days').toDate(),
    })
    vi.spyOn(NetworkService, 'getStudentClasses').mockResolvedValue({
      classes: [studentClass],
    })
    vi.spyOn(NetworkService, 'getStudentAssignments').mockResolvedValue({
      assignments: [pastAssignment, currentAssignment],
    } as StudentAssignments)
    vi.spyOn(NetworkService, 'getAssignmentDocuments').mockResolvedValue({
      assignmentDocuments: [],
    })

    const wrapper = getWrapper()
    await flushPromises()

    const { currentAssignments, pastAssignments } = getElements(wrapper)

    expect(currentAssignments.length).toBe(1)
    expect(pastAssignments.length).toBe(1)
    expect(currentAssignments[0].element.innerHTML).toContain(
      currentAssignment.title
    )
    expect(pastAssignments[0].element.innerHTML).toContain(pastAssignment.title)
  })

  test('shows the current assignments in ascending order of due date (i.e. soonest to being due first)', async () => {
    const studentClass = buildStudentClass()
    const assignmentFirst = buildStudentAssignment(studentClass.id, {
      dueDate: dayjs().add(1, 'day').toDate(),
    })
    const assignmentMiddle = buildStudentAssignment(studentClass.id, {
      dueDate: dayjs().add(2, 'day').toDate(),
    })
    const assignmentLast = buildStudentAssignment(studentClass.id, {
      dueDate: dayjs().add(3, 'day').toDate(),
    })

    vi.spyOn(NetworkService, 'getStudentClasses').mockResolvedValue({
      classes: [studentClass],
    })
    vi.spyOn(NetworkService, 'getStudentAssignments').mockResolvedValue({
      assignments: [assignmentMiddle, assignmentLast, assignmentFirst],
    } as StudentAssignments)
    vi.spyOn(NetworkService, 'getAssignmentDocuments').mockResolvedValue({
      assignmentDocuments: [],
    })

    const wrapper = getWrapper()
    await flushPromises()

    const {
      currentAssignments,
      currentAssignmentsTitles,
      currentAssignmentsDueDates,
    } = getElements(wrapper)
    expect(currentAssignments.length).toBe(3)
    expect(currentAssignmentsTitles[0].element.innerHTML).toBe(
      assignmentFirst.title
    )
    expect(currentAssignmentsDueDates[0].element.innerHTML).toContain(
      dayjs(assignmentFirst.dueDate).format('MM/DD/YYYY')
    )
    expect(currentAssignmentsTitles[1].element.innerHTML).toContain(
      assignmentMiddle.title
    )
    expect(currentAssignmentsDueDates[1].element.innerHTML).toContain(
      dayjs(assignmentMiddle.dueDate).format('MM/DD/YYYY')
    )
    expect(currentAssignmentsTitles[2].element.innerHTML).toContain(
      assignmentLast.title
    )
    expect(currentAssignmentsDueDates[2].element.innerHTML).toContain(
      dayjs(assignmentLast.dueDate).format('MM/DD/YYYY')
    )
  })

  test('shows the past assignments in descending order of due date (i.e. most recently due first)', async () => {
    const studentClass = buildStudentClass()
    const assignmentFirst = buildStudentAssignment(studentClass.id, {
      dueDate: dayjs().subtract(1, 'day').toDate(),
    })
    const assignmentMiddle = buildStudentAssignment(studentClass.id, {
      dueDate: dayjs().subtract(2, 'day').toDate(),
    })
    const assignmentLast = buildStudentAssignment(studentClass.id, {
      dueDate: dayjs().subtract(3, 'day').toDate(),
    })

    vi.spyOn(NetworkService, 'getStudentClasses').mockResolvedValue({
      classes: [studentClass],
    })
    vi.spyOn(NetworkService, 'getStudentAssignments').mockResolvedValue({
      assignments: [assignmentMiddle, assignmentLast, assignmentFirst],
    } as StudentAssignments)
    vi.spyOn(NetworkService, 'getAssignmentDocuments').mockResolvedValue({
      assignmentDocuments: [],
    })

    const wrapper = getWrapper()
    await flushPromises()

    const { pastAssignments, pastAssignmentsTitles, pastAssignmentsDueDates } =
      getElements(wrapper)
    expect(pastAssignments.length).toBe(3)
    expect(pastAssignmentsTitles[0].element.innerHTML).toBe(
      assignmentFirst.title
    )
    expect(pastAssignmentsDueDates[0].element.innerHTML).toContain(
      dayjs(assignmentFirst.dueDate).format('MM/DD/YYYY')
    )
    expect(pastAssignmentsTitles[1].element.innerHTML).toContain(
      assignmentMiddle.title
    )
    expect(pastAssignmentsDueDates[1].element.innerHTML).toContain(
      dayjs(assignmentMiddle.dueDate).format('MM/DD/YYYY')
    )
    expect(pastAssignmentsTitles[2].element.innerHTML).toContain(
      assignmentLast.title
    )
    expect(pastAssignmentsDueDates[2].element.innerHTML).toContain(
      dayjs(assignmentLast.dueDate).format('MM/DD/YYYY')
    )
  })

  test('does not show assignments with start dates in the future', async () => {
    const studentClass = buildStudentClass()
    const assignmentInFuture = buildStudentAssignment(studentClass.id, {
      startDate: dayjs().add(1, 'day').toDate(),
    })

    vi.spyOn(NetworkService, 'getStudentClasses').mockResolvedValue({
      classes: [studentClass],
    })
    vi.spyOn(NetworkService, 'getStudentAssignments').mockResolvedValue({
      assignments: [assignmentInFuture],
    } as StudentAssignments)
    vi.spyOn(NetworkService, 'getAssignmentDocuments').mockResolvedValue({
      assignmentDocuments: [],
    })

    const wrapper = getWrapper()
    await flushPromises()

    const { currentAssignments, pastAssignments } = getElements(wrapper)
    expect(currentAssignments.length).toBe(0)
    expect(pastAssignments.length).toBe(0)
  })

  test('shows a past assignment as completed even if the due date is not yet past', async () => {
    const studentClass = buildStudentClass()
    const completedAssignment = buildStudentAssignment(studentClass.id, {
      // Assignment isn't due for another 5 days.
      dueDate: dayjs().add(5, 'days').toDate(),
      isCompleted: true,
      startDate: dayjs().subtract(7, 'day').toDate(),
    })

    vi.spyOn(NetworkService, 'getStudentClasses').mockResolvedValue({
      classes: [studentClass],
    })
    vi.spyOn(NetworkService, 'getStudentAssignments').mockResolvedValue({
      assignments: [completedAssignment],
    } as StudentAssignments)
    vi.spyOn(NetworkService, 'getAssignmentDocuments').mockResolvedValue({
      assignmentDocuments: [],
    })

    const wrapper = getWrapper()
    await flushPromises()

    const { currentAssignments, pastAssignments, pastAssignmentsStatuses } =
      getElements(wrapper)
    expect(currentAssignments.length).toBe(0)
    expect(pastAssignments.length).toBe(1)
    expect(pastAssignmentsStatuses.length).toBe(1)
    expect(pastAssignmentsStatuses[0].element.innerHTML).toBe('Completed')
  })

  test('show a past assignment as completed if past the due date and was completed', async () => {
    const studentClass = buildStudentClass()
    const completedAssignment = buildStudentAssignment(studentClass.id, {
      dueDate: dayjs().subtract(2, 'days').toDate(),
      isCompleted: true,
      startDate: dayjs().subtract(7, 'day').toDate(),
    })

    vi.spyOn(NetworkService, 'getStudentClasses').mockResolvedValue({
      classes: [studentClass],
    })
    vi.spyOn(NetworkService, 'getStudentAssignments').mockResolvedValue({
      assignments: [completedAssignment],
    } as StudentAssignments)
    vi.spyOn(NetworkService, 'getAssignmentDocuments').mockResolvedValue({
      assignmentDocuments: [],
    })

    const wrapper = getWrapper()
    await flushPromises()

    const { currentAssignments, pastAssignments, pastAssignmentsStatuses } =
      getElements(wrapper)
    expect(currentAssignments.length).toBe(0)
    expect(pastAssignments.length).toBe(1)
    expect(pastAssignmentsStatuses.length).toBe(1)
    expect(pastAssignmentsStatuses[0].element.innerHTML).toBe('Completed')
  })

  test('shows a past assignment as incomplete if past the due date and not completed', async () => {
    const studentClass = buildStudentClass()
    const incompleteAssignment = buildStudentAssignment(studentClass.id, {
      dueDate: dayjs().subtract(1, 'day').toDate(),
      isCompleted: false,
      startDate: dayjs().subtract(7, 'day').toDate(),
    })

    vi.spyOn(NetworkService, 'getStudentClasses').mockResolvedValue({
      classes: [studentClass],
    })
    vi.spyOn(NetworkService, 'getStudentAssignments').mockResolvedValue({
      assignments: [incompleteAssignment],
    } as StudentAssignments)
    vi.spyOn(NetworkService, 'getAssignmentDocuments').mockResolvedValue({
      assignmentDocuments: [],
    })

    const wrapper = getWrapper()
    await flushPromises()

    const { currentAssignments, pastAssignments, pastAssignmentsStatuses } =
      getElements(wrapper)
    expect(currentAssignments.length).toBe(0)
    expect(pastAssignments.length).toBe(1)
    expect(pastAssignmentsStatuses.length).toBe(1)
    expect(pastAssignmentsStatuses[0].element.innerHTML).toBe('Incomplete')
  })

  test('starts a session with the subject when click to start a session', async () => {
    const routerPushSpy = vi.spyOn(router, 'push')
    const studentClass = buildStudentClass()
    const assignment = buildStudentAssignment(studentClass.id, {
      dueDate: dayjs().add(3, 'day').toDate(),
      isCompleted: false,
    })

    vi.spyOn(NetworkService, 'getStudentClasses').mockResolvedValue({
      classes: [studentClass],
    })
    vi.spyOn(NetworkService, 'getStudentAssignments').mockResolvedValue({
      assignments: [assignment],
    } as StudentAssignments)
    vi.spyOn(NetworkService, 'getAssignmentDocuments').mockResolvedValue({
      assignmentDocuments: [],
    })

    const wrapper = getWrapper()
    await flushPromises()

    const { startSessionButtons } = getElements(wrapper)
    expect(startSessionButtons.length).toBe(1)
    await startSessionButtons[0].trigger('click')

    expect(routerPushSpy).toHaveBeenCalledWith(
      `/session/math/${assignment.subjectName}?assignmentId=${assignment.id}`
    )
    routerPushSpy.mockReset()
  })

  test('navigates to view the assignment details if click the assignment title', async () => {
    const routerPushSpy = vi.spyOn(router, 'push')
    routerPushSpy.mockReset()

    const studentClass = buildStudentClass()
    const assignment = buildStudentAssignment(studentClass.id, {
      dueDate: dayjs().add(3, 'day').toDate(),
      isCompleted: false,
    })

    vi.spyOn(NetworkService, 'getStudentClasses').mockResolvedValue({
      classes: [studentClass],
    })
    vi.spyOn(NetworkService, 'getStudentAssignments').mockResolvedValue({
      assignments: [assignment],
    } as StudentAssignments)
    vi.spyOn(NetworkService, 'getAssignmentDocuments').mockResolvedValue({
      assignmentDocuments: [],
    })

    const wrapper = getWrapper()
    await flushPromises()

    const { currentAssignmentsTitles } = getElements(wrapper)
    expect(currentAssignmentsTitles.length).toBe(1)
    await currentAssignmentsTitles[0].trigger('click')

    expect(routerPushSpy).toHaveBeenCalledWith(
      `/classes/${assignment.classId}/assignments/${assignment.id}`
    )
    routerPushSpy.mockReset()
  })
})
