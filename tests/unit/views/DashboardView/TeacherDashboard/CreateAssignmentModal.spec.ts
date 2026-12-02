import { useSubjectsStore } from '@/stores/subjects'
import { mount } from '@vue/test-utils'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import CreateAndEditAssignmentModal from '@/components/CreateAndEditAssignmentModal.vue'
import { describe, expect, test, vi } from 'vitest'
import router from '@/router'

const classes = [
  {
    id: 'class-1',
    userId: 'teacher',
    name: 'Class 1',
    code: 'FYAEI1',
    topicId: 1,
    active: true,
    totalStudents: 1,
    createdAt: '2024-09-20T19:06:50.014Z',
    updatedAt: '2024-09-20T19:06:50.014Z',
  },
  {
    id: 'class-2',
    userId: 'teacher',
    name: 'Class 2',
    code: '7531PV',
    topicId: 2,
    active: true,
    totalStudents: 0,
    createdAt: '2024-09-23T18:19:21.059Z',
    updatedAt: '2024-09-23T18:19:21.059Z',
  },
]

const classStudents = [
  {
    id: 'student-1',
    firstName: 'Student',
    lastName: 'One',
  },
  {
    id: 'student-2',
    firstName: 'Student',
    lastName: 'Two',
  },
]

const topics = [
  {
    id: 1,
    name: 'math',
    displayName: 'Math',
    iconLink: 'https://cdn.upchieve.org/site-images/topic-icons/math.svg',
    dashboardOrder: 1,
    trainingOrder: 1,
  },
  {
    id: 2,
    name: 'science',
    displayName: 'Science',
    iconLink: 'https://cdn.upchieve.org/site-images/topic-icons/science.svg',
    dashboardOrder: 3,
    trainingOrder: 2,
  },
  {
    id: 3,
    name: 'college',
    displayName: 'College Counseling',
    iconLink: 'https://cdn.upchieve.org/site-images/topic-icons/college.svg',
    dashboardOrder: 5,
    trainingOrder: 5,
  },
  {
    id: 5,
    name: 'readingWriting',
    displayName: 'English',
    iconLink: 'https://cdn.upchieve.org/site-images/topic-icons/english.svg',
    dashboardOrder: 2,
    trainingOrder: 3,
  },
  {
    id: 6,
    name: 'socialStudies',
    displayName: 'Social Studies',
    iconLink:
      'https://cdn.upchieve.org/site-images/topic-icons/social-studies.svg',
    dashboardOrder: 4,
    trainingOrder: 4,
  },
  {
    id: 4,
    name: 'sat',
    displayName: 'SAT & ACT Prep',
    iconLink: 'https://cdn.upchieve.org/site-images/topic-icons/sat.svg',
    dashboardOrder: 6,
    trainingOrder: 6,
  },
]
const algebra = {
  id: 2,
  name: 'algebraOne',
  displayName: 'Algebra 1',
  topicId: 1,
  topicName: 'math',
}

const assignment = {
  id: 'assignment-1',
  classId: 'class-1',
  title: 'Fractions',
  isRequired: false,
  startDate: '2030-01-05T12:00:00.000Z',
  dueDate: '2030-01-12T12:00:00.000Z',
  numberOfSessions: 2,
  minDurationInMinutes: 15,
  subjectId: algebra.id,
  studentIds: ['student-1'],
  createdAt: '2030-01-01T12:00:00.000Z',
}

const getWrapper = (modalData: Record<string, unknown> = {}) => {
  useSubjectsStore().subjects = {
    algebraOne: { ...algebra, active: true },
  } as never

  const onAssignmentCreated = vi.fn()
  const onAssignmentEdited = vi.fn()

  const wrapper = mount(CreateAndEditAssignmentModal, {
    global: {
      plugins: [router],
    },
    props: {
      modalData: {
        classes,
        currentClass: classes[0],
        classStudents,
        topics,
        onAssignmentCreated,
        onAssignmentEdited,
        ...modalData,
      } as never,
    },
  })

  return { wrapper, onAssignmentCreated, onAssignmentEdited }
}

const assignButton = (wrapper: ReturnType<typeof getWrapper>['wrapper']) =>
  wrapper.find('[data-testid="create-assignment-btn"]')

describe('Create Assignment Modal', () => {
  test.each([
    ['a new assignment has no title or subject', {}, true],
    ['an edited assignment is complete', { assignment }, false],
    [
      'an edited assignment without a title',
      { assignment: { ...assignment, title: '' } },
      true,
    ],
    [
      'an edited assignment without a session count',
      { assignment: { ...assignment, numberOfSessions: 0 } },
      true,
    ],
  ])('Assign button state: %s', (_name, modalData, disabled) => {
    const { wrapper } = getWrapper(modalData)

    expect(assignButton(wrapper).attributes('disabled') !== undefined).toBe(
      disabled
    )
  })

  test('onAssignmentCreated is called once a title and subject are chosen', async () => {
    await router.push(`/dashboard/teacher`)
    const { wrapper, onAssignmentCreated } = getWrapper()

    await wrapper
      .find('input[placeholder="Untitled Assignment"]')
      .setValue('Assignment')
    await wrapper
      .findAllComponents(FormSelect)
      .find((select) => select.props('name') === 'session-to-complete')
      ?.setValue(algebra)
    await assignButton(wrapper).trigger('click')

    expect(onAssignmentCreated).toHaveBeenCalledTimes(1)
  })

  test('onAssignmentEdited is called with the students that changed', async () => {
    const { wrapper, onAssignmentEdited } = getWrapper({ assignment })

    await assignButton(wrapper).trigger('click')

    expect(onAssignmentEdited).toHaveBeenCalledTimes(1)
    expect(onAssignmentEdited).toHaveBeenCalledWith(
      expect.objectContaining({
        studentsToAdd: [],
        studentsToRemove: [],
        selectedStudentIds: ['student-1'],
      })
    )
  })
})
