<template>
  <div class="class-details-view" ref="classDetails">
    <router-view v-if="isChildRoute" />
    <div v-else class="main">
      <div class="class-header">
        <div class="class-info">
          <div class="start-col">
            <div class="subject-icon-container">
              <img
                v-if="classData.topicId"
                :src="topicIdToTopic[classData.topicId]?.iconLink"
                class="subject-icon"
                aria-hidden
              />
              <task-badge v-else class="subject-icon" aria-hidden />
              <clever-logo v-if="classData.cleverId" class="clever-logo" />
            </div>
            <h1 data-testid="class-name">{{ classData.name }}</h1>
            <span class="students-text" data-testid="student-count"
              >{{ classData.totalStudents || '0' }}
              {{ plural(classData.totalStudents ?? 0, 'student')
              }}<template v-if="pendingStudents.length"
                >, {{ pendingStudents.length }} pending</template
              ></span
            >
            <button
              type="button"
              v-if="!classData.cleverId"
              class="open-teacher-code-modal"
              data-testid="class-code-btn"
              @click="openTeacherCodeModal"
            >
              <LinkUnion /><span class="class-code-text">Class Code</span>
            </button>
          </div>
          <div class="end-col">
            <button
              type="button"
              class="edit-class-btn"
              data-testid="edit-class-btn"
              @click="openEditClassModal()"
            >
              <Pencil class="pencil" /> Edit Class
            </button>
            <button
              type="button"
              class="create-assignment-btn"
              data-testid="create-assignment-btn"
              @click="openCreateAssignmentModal()"
            >
              Assign Tutoring
            </button>
          </div>
        </div>
      </div>
      <div class="tabs">
        <p
          class="tabs__header-type"
          :class="isSelected === 'students-tab' ? 'is-selected' : null"
          @click="openTab('students-tab')"
          data-testid="students-tab"
          role="button"
        >
          Students
        </p>
        <p
          class="tabs__header-type"
          :class="isSelected === 'assignments-tab' ? 'is-selected' : null"
          @click="openTab('assignments-tab')"
          data-testid="assignments-tab"
          role="button"
        >
          Assignments
        </p>
      </div>
      <div v-if="isSelected === 'students-tab'" class="classes-container">
        <loader v-if="isLoading" />
        <div v-else-if="!students.length && !pendingStudents.length">
          <div
            v-if="classData.cleverId"
            class="empty-sessions-container"
            data-testid="clever-empty-msg"
          >
            <p>We can't seem to find any students in your Clever class</p>
            <p class="sub-text">
              If this is a mistake, try Clever Resync or reach out to your
              partnership manager.
            </p>
          </div>
          <div v-else class="empty-sessions-container">
            <Checklist />
            <p data-testid="no-students-msg" class="sub-text">
              You currently don't have any students in this class. Click here to
              share the code with your students!
            </p>
            <button
              type="button"
              v-if="!classData.cleverId"
              class="uc-form-button"
              data-testid="get-code-btn"
              @click="openTeacherCodeModal"
            >
              Get Code
            </button>
          </div>
        </div>
        <div v-else class="class-details">
          <div class="filter-controls">
            <FormSelect
              v-if="topics.length"
              class="topics-dropdown"
              name="topic"
              label="Subject"
              :placeholder="subjectPlaceholder"
              optionTextField="displayName"
              :reduce="(option: { name: string }) => option.name"
              :options="[
                ...topics,
                { name: 'other', displayName: 'All Subjects' },
              ]"
              v-model="filters.topic.name"
            />
            <FormDateInput
              class="date-input"
              label="Sessions From"
              id="session-activity-from"
              name="session-activity-from"
              :placeholder="filters.sessionActivityFrom"
              v-model="filters.sessionActivityFrom"
            />
            <FormDateInput
              class="date-input"
              label="To"
              id="session-activity-to"
              name="session-activity-to"
              :placeholder="filters.sessionActivityTo"
              v-model="filters.sessionActivityTo"
            />
          </div>
          <table class="classes-table">
            <tr>
              <th>Student</th>
              <th># of Sessions</th>
              <th>Time Tutored</th>
              <th>Last Session</th>
              <th>Details</th>
              <th v-if="!classData.cleverId"></th>
            </tr>
            <tr
              v-for="student in students"
              :key="student.id"
              data-testid="student-row"
            >
              <td>{{ student.firstName }} {{ student.lastName }}</td>
              <td data-testid="student-num-sessions">
                {{ student.numSessions }}
              </td>
              <td data-testid="student-time-tutored">
                {{ student.timeTutored }}
              </td>
              <td data-testid="student-last-session">
                {{ student.lastSession }}
              </td>
              <td>
                <button
                  type="button"
                  class="view-details-btn"
                  @click="viewStudentDetails(student)"
                  :data-testid="`view-details-btn-${student.id}`"
                >
                  View Details
                </button>
              </td>
              <td v-if="!classData.cleverId">
                <div class="menu-button">
                  <button
                    type="button"
                    @click="openStudentMenu(student)"
                    class="student-menu-btns"
                  >
                    <MenuButtonsIcon
                      class="menu-btns"
                      :data-testid="`student-menu-btn-${student.id}`"
                    />
                  </button>
                </div>
                <div
                  class="student-menu"
                  v-if="toggledStudentMenuId === student.id"
                >
                  <button
                    type="button"
                    data-testid="remove-student-btn"
                    @click="removeStudent(student.id)"
                  >
                    <p><RemoveIcon /> Remove from class</p>
                  </button>
                </div>
              </td>
            </tr>
            <tr
              v-for="student in pendingStudents"
              :key="student.id"
              class="pending-student-row"
              data-testid="pending-student-row"
              tabindex="0"
              :aria-label="`${student.firstName} ${student.lastName}: ${PENDING_STUDENT_TOOLTIP}`"
            >
              <td
                v-for="(cell, index) in pendingStudentCells(student)"
                :key="index"
                v-tooltip="{
                  ...pendingStudentTooltipOptions,
                  position: index === 0 ? 'right' : 'top',
                }"
              >
                {{ cell }}
              </td>
            </tr>
          </table>
        </div>
      </div>
      <div
        v-else
        :class="
          !assignments.length
            ? 'assignments-container-empty'
            : 'assignments-container'
        "
      >
        <div
          data-testid="no-assignments"
          v-if="!assignments.length"
          class="empty-assignments-container"
        >
          <h1>No Assignments Yet!</h1>
          <p>
            Create an assignment to kickstart your students' learning journey.
          </p>
          <button
            type="button"
            class="create-assignment-btn"
            data-testid="create-assignment-empty-btn"
            @click="openCreateAssignmentModal()"
          >
            Assign Tutoring
          </button>
        </div>
        <div v-else class="assignments-cards" data-testid="has-assignments">
          <div
            v-for="assignment in assignments"
            :key="assignment.id"
            class="assignment-card-wrapper"
          >
            <div class="assignment-card">
              <div class="assignment-icon">
                <AssignmentIcon />
              </div>
              <div class="assignment-info">
                <div class="assignment-heading">
                  <button
                    type="button"
                    class="assignment-info-btn"
                    :data-testid="`view-assignment-btn-${assignment.id}`"
                    @click="viewAssignment(assignment.id)"
                  >
                    <h1 :data-testid="'assignment-title-' + assignment.id">
                      {{ assignment.title }}
                    </h1>
                  </button>
                  <button
                    type="button"
                    class="assignment-menu-btns"
                    @click="toggleAssignmentMenu(assignment.id)"
                  >
                    <VerticalMenuButtonsIcon
                      class="menu-btns"
                      :data-testid="`assignment-menu-btn-${assignment.id}`"
                    />
                  </button>
                  <div
                    v-if="toggledAssignmentMenuId === assignment.id"
                    class="assignment-menu"
                  >
                    <button
                      type="button"
                      data-testid="delete-assignment-btn"
                      @click="
                        openRemoveAssignmentConfirmationModal(assignment.id)
                      "
                    >
                      <div class="assignment-menu-item">
                        <TrashIcon class="trash-icon" />
                        <span class="delete-btn">Delete</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      data-testid="edit-assignment-btn"
                      @click="openEditAssignmentModal(assignment)"
                    >
                      <div class="assignment-menu-item">
                        <Pencil class="pencil-icon" />
                        <span>Edit</span>
                      </div>
                    </button>
                  </div>
                </div>
                <p
                  :data-testid="'assignment-due-date-' + assignment.id"
                  class="due-date-text"
                >
                  Due date: {{ formatTimestamp(assignment.dueDate) }}
                </p>
                <div v-if="!assignment.studentAssignments?.length">
                  <p
                    data-testid="no-students-assigned"
                    class="no-students-assigned"
                  >
                    No students have been assigned.
                  </p>
                </div>
                <button
                  type="button"
                  v-else
                  class="student-completion"
                  @click="toggleStudentCompletion(assignment.id)"
                  data-testid="student-completion"
                >
                  Student completion
                  {{
                    assignment.studentAssignments.filter((c) => !!c.submittedAt)
                      .length
                  }}/{{ assignment.studentAssignments.length }}
                </button>
              </div>
            </div>

            <div
              v-if="toggledAssignmentId === assignment.id"
              class="students-container"
              data-testid="completion-list"
            >
              <div
                v-for="(student, index) in assignment.studentAssignments"
                :key="index"
                class="student-row"
              >
                <span v-if="student.submittedAt" class="check-mark"
                  ><Check class="check"
                /></span>
                <span v-else class="check-mark"></span>
                <p class="student-name">
                  {{ student.firstName }} {{ student.lastName }}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  provide,
  ref,
  useTemplateRef,
} from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { useSubjectsStore } from '@/stores/subjects'
import Loader from '@/components/Loader.vue'
import LinkUnion from '@/assets/LinkUnion.svg'
import Checklist from '@/assets/Checklist.svg'
import Check from '@/assets/check.svg'
import CleverLogo from '@/components/CleverLogo.vue'
import AssignmentIcon from '@/assets/AssignmentIcon.svg'
import Pencil from '@/assets/pencil.svg'
import { showToast } from '@/utils/toast'
import { plural } from '@/utils/plural'
import { useTeacherClass } from '@/composables/useTeacherClass'
import { useTeacherClassStudents } from '@/composables/useTeacherClassStudents'
import { useTeacherClassAssignments } from '@/composables/useTeacherClassAssignments'
import MenuButtonsIcon from '@/assets/Menu.svg'
import VerticalMenuButtonsIcon from '@/assets/VerticalMenuButtons.svg'
import TrashIcon from '@/assets/trash.svg'
import RemoveIcon from '@/assets/Remove.svg'
import FormDateInput from '@/components/FormInputs/FormDateInput.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import { vTooltip } from 'maz-ui'
import type { PendingStudentPublic } from '@upchieve/api-contracts/teachers'

const PENDING_STUDENT_TOOLTIP =
  "This student already has an UPchieve account. They'll join this class the next time they sign in with Clever."
const pendingStudentTooltipOptions = {
  text: PENDING_STUDENT_TOOLTIP,
  color: 'black',
  position: 'top',
}

const route = useRoute()
const router = useRouter()
const { topics, topicIdToTopic } = storeToRefs(useSubjectsStore())
const classDetails = useTemplateRef<HTMLElement>('classDetails')

const {
  classData,
  classes,
  error,
  classId,
  loadClass,
  openTeacherCodeModal,
  openEditClassModal,
} = useTeacherClass()
const {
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
} = useTeacherClassStudents(classId, classData, error)
const {
  assignments,
  toggledAssignmentId,
  toggledAssignmentMenuId,
  formatTimestamp,
  openRemoveAssignmentConfirmationModal,
  getAssignments,
  viewAssignment,
  toggleStudentCompletion,
  toggleAssignmentMenu,
  openCreateAssignmentModal,
  openEditAssignmentModal,
} = useTeacherClassAssignments(
  classId,
  classData,
  error,
  classes,
  unfilteredStudents
)

provide(
  'classData',
  computed(() => classData.value)
)
provide(
  'assignments',
  computed(() => assignments.value)
)

const isLoading = ref(true)

const isSelected = computed(() =>
  route.name === 'ClassDetailsView' ? 'students-tab' : 'assignments-tab'
)
const isChildRoute = computed(
  () => route.name === 'StudentDetailsView' || route.name === 'AssignmentView'
)

function pendingStudentCells(student: PendingStudentPublic) {
  const cells = [`${student.firstName} ${student.lastName}`, '-', '-', '-', '']
  if (!classData.value.cleverId) cells.push('')
  return cells
}

function closeMenu(event: MouseEvent) {
  if (!(event.target instanceof Element)) return
  if (
    !event.target.classList.contains('menu-btns') &&
    (toggledStudentMenuId.value || toggledAssignmentMenuId.value)
  ) {
    toggledStudentMenuId.value = null
    toggledAssignmentMenuId.value = null
  }
}

function openTab(tabTo: 'students-tab' | 'assignments-tab') {
  if (tabTo === 'students-tab') {
    router.push(`/dashboard/teacher/class/${classData.value.id}`)
  } else if (tabTo === 'assignments-tab') {
    router.push(`/dashboard/teacher/class/${classData.value.id}/assignments`)
  }
}

onMounted(() => {
  classDetails.value?.addEventListener('click', closeMenu)
})

onBeforeUnmount(() => {
  classDetails.value?.removeEventListener('click', closeMenu)
})

async function load() {
  try {
    isLoading.value = true
    if (!(await loadClass())) return

    await initSubjectFilter(classData.value.topicId)

    await Promise.all([getClassStudents(), getAssignments()])
  } catch {
    showToast(
      'Something went wrong. Please refresh the page and try again.',
      true
    )
  } finally {
    isLoading.value = false
  }
}

load()
</script>

<style lang="scss" scoped>
.main {
  @include flex-container(column, center);
  flex-grow: 1;
}

.class-details-view {
  padding: 0;
  height: 100%;
}

.class-details {
  width: 100%;
}

.filter-controls {
  @include flex-container(row, center, flex-start);
  gap: 10px;
  margin-bottom: 10px;
  align-items: center;
  width: fit-content;

  @include breakpoint-below('medium') {
    @include flex-container(column, center);
  }
}

.topics-dropdown {
  background-color: #ffffff;
  border-radius: 5px;
  margin: 0px;
  min-width: 200px;
}

.date-input {
  margin: 0px;
}

.empty-sessions-container {
  @include flex-container(column, center, center);
  height: 300px;

  p {
    color: $c-soft-black;
    font-size: 24px;
    font-weight: 600;
    margin: 0;
    text-align: center;

    &.sub-text {
      font-size: 16px;
      margin: 12px;
      color: $c-secondary-grey;
      font-weight: 400;
      width: 400px;
    }
  }

  button {
    width: 200px;
  }
}

.class-code-text {
  margin-left: 5px;
  color: $c-information-blue;
}

.class-header p {
  color: #77778b;
}

.class-info {
  @include flex-container(row, space-between, left);
  margin-bottom: 10px;

  h1 {
    font-size: 24px;
    margin-right: 14px;
    margin-bottom: 0;
  }
}

.start-col {
  @include flex-container(row, left, center);

  span {
    font-size: 15px;
    margin-right: 14px;
  }
}

.end-col {
  @include flex-container(row, right, center);
  gap: 16px;
}

.edit-class-btn {
  @include flex-container(row, center, center);
  background-color: #ffffff;
  gap: 6px;
  border-radius: 24px;
  padding: 10px 12px;
  border: $c-border-grey 1px solid;
  color: $c-soft-black;
  max-height: 44px;
  font-weight: 500;
}

.pencil {
  height: 100%;
  padding: 6px;
}
.create-assignment-btn {
  background-color: $c-information-blue;
  border-radius: 24px;
  padding: 10px 16px;
  color: #ffffff;
  font-size: 16px;
}

.open-teacher-code-modal {
  font-size: 15px;
  color: $c-information-blue;
}

.students-text {
  color: #666f7d;
}

.classes-container {
  margin-top: 16px;
  flex-grow: 1;
  @include flex-container(column, center, center);
}

.classes-table {
  width: 100%;
  // Round the corner cells instead of clipping with overflow: hidden, so the
  // pending student tooltip isn't cut off.
  border-collapse: separate;
  border-spacing: 0;
  border-radius: 10px;
  background-color: #ffffff;

  th {
    background-color: #e3f2fd;
    padding: 8px 12px;
    font-size: 16px;
    font-weight: 500;
  }

  th:first-child {
    border-top-left-radius: 10px;
  }

  th:last-child {
    border-top-right-radius: 10px;
  }

  tr:last-child td:first-child {
    border-bottom-left-radius: 10px;
  }

  tr:last-child td:last-child {
    border-bottom-right-radius: 10px;
  }

  tr {
    text-align: left;
  }

  td {
    padding: 12px 8px;
    font-weight: 400;
    font-size: 14px;
  }
}

.view-details-btn {
  font-size: 14px;
  color: $c-information-blue;
  font-weight: 500;
}

.pending-student-row {
  color: $c-default-grey;
  background-color: $c-background-grey;
  cursor: help;
}

.pending-student-row td:before {
  transition-duration: 0ms;
}

.assignments-container {
  @include flex-container(column, flex-start, flex-start);
  background-color: #ffffff;
  flex-grow: 1;
}

.assignments-container-empty {
  @include flex-container(column, center, center);
  background-color: #ffffff;
  flex-grow: 1;
  min-height: 40vh;
}

.empty-assignments-container {
  @include flex-container(column, center, center);
  gap: 0.5em;
  h1 {
    font-size: 20px;
  }
}

.assignment-card-wrapper {
  @include flex-container(column, flex-start, center);
  position: relative;
  margin-bottom: 20px;
}

.students-container {
  @include flex-container(column, flex-start);
  background-color: #ffffff;
  border: solid 1px #d8dee5;
  box-shadow: 0px 4px 8px rgba(0, 0, 0, 0.2);
  padding: 8px;
  position: absolute;
  top: 90%;
  left: 20%;
  width: 100%;
  z-index: 3;
  margin-bottom: 16px;
}

.assignment-card {
  @include flex-container(row, flex-start, flex-start);
  padding: 12px 8px;
  border: 1px solid $c-border-grey;
  border-radius: 8px;
  background-color: #ffffff;
  margin-bottom: 16px;

  @include breakpoint-below('medium') {
    width: 80%;
  }

  @include breakpoint-above('medium') {
    width: 350px;
  }

  .assignment-icon {
    margin: 0 8px;
  }

  .assignment-info {
    @include flex-container(column, flex-start, flex-start);
    overflow: hidden;
    flex-grow: 1;

    h1 {
      font-size: 18px;
      white-space: nowrap;
      text-overflow: ellipsis;
      overflow: hidden;
      width: 250px;
      text-align: left;

      @include breakpoint-below('medium') {
        width: 120px;
      }
    }

    due-date-text,
    .no-students-assigned {
      font-size: 16px;
      margin: 8px 0 0;
    }

    .student-completion,
    .no-students-assigned {
      padding-left: 0;
      margin-top: 1.25rem;
      color: $c-information-blue;
      font-weight: 500;
      text-align: left;
    }

    .no-students-assigned {
      color: $c-secondary-grey;
    }
  }
}

.assignments-cards {
  @include flex-container(row, flex-start, flex-start);
  flex-grow: 1;
  margin: 20px;
  gap: 24px;
  flex-wrap: wrap;
  z-index: 1;
}

.student-row {
  @include flex-container(row, flex-start);
  word-wrap: break-word;
  overflow-wrap: break-word;
}

.student-name {
  flex: 1;
  overflow: hidden;
}

.check-mark {
  display: table-cell;
  padding-right: 8px;
  width: 40px;
  text-align: center;
  height: 20px;
}

.tabs {
  @include flex-container(row, flex-start, left);
  margin-top: 1em;
  text-align: left;
  gap: 2em;
  border-bottom: 4px solid #d8dee5;
  z-index: 0;

  &__header-type {
    padding-bottom: 0.8em;
    font-size: 16px;
    margin-bottom: -4px;
    border-bottom: 4px solid transparent;
    padding-right: 0.5em;
    text-align: left;

    &:hover {
      cursor: pointer;
    }
  }
}

.is-selected {
  border-bottom: 4px solid $c-success-green;
  z-index: 5;
}

.menu-button {
  @include flex-container(column, center, center);
  width: 30px;
  height: 30px;
}

.menu-button:hover {
  border-radius: 100%;
  background-color: $c-background-grey;
}

.student-menu {
  @include flex-container(column, center, center);
  border: 1px solid $c-border-grey;
  border-radius: 6px;
  padding: 8px;
  position: absolute;
  right: 7%;
  width: auto;
  z-index: 3;
  background-color: #fff;

  p {
    margin-bottom: 0;
  }
}

.assignment-heading {
  @include flex-container(row, space-between, center);
  width: 100%;
}

.assignment-menu-btns {
  text-align: right;
}

.assignment-info-btn {
  padding: 0;
}

.assignment-menu {
  @include flex-container(column, center, flex-start);
  border-radius: 4px;
  padding: 16px;
  position: absolute;
  left: 90%;
  top: 30%;
  width: 160px;
  z-index: 10;
  background-color: #fff;
  gap: 10px;
  box-shadow: 0px 8px 20px 4px rgba(0, 0, 0, 0.12);
}

.assignment-menu-item {
  @include flex-container(row, flex-start, center);
  gap: 10px;

  .delete-btn {
    color: red;
  }

  .trash-icon {
    fill: red;
    height: 20px;
    width: auto;
  }

  .pencil-icon {
    height: 20px;
    width: auto;
  }
}

.subject-icon-container {
  position: relative;
}
.subject-icon {
  height: 40px;
  margin-right: 12px;
  width: 40px;
}

.clever-logo {
  bottom: -4px;
  position: absolute;
  right: 4px;
  width: 20px;
}
</style>
