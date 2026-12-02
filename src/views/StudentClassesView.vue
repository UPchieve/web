<script lang="ts" setup>
import type { AxiosError } from 'axios'
import { dayjs } from '@/utils/time-utils'
import { computed, onMounted, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'

import ArrowIcon from '@/assets/arrow.svg'
import BinderIcon from '@/assets/binder-icon.svg'
import CheckIcon from '@/assets/check.svg'
import CrossIcon from '@/assets/cross.svg'
import TaskBadge from '@/assets/task-badge.svg'
import UpdogCrying from '@/assets/updog-crying.svg'
import ActivityDot from '@/components/ActivityDot.vue'
import Loader from '@/components/Loader.vue'
import NetworkService from '@/services/NetworkService'
import { useSubjectsStore } from '@/stores/subjects'
import type { TeacherClassForStudentPublic } from '@/types/teachers'
import type { AssignmentDocumentPublic } from '@/types/assignments'
import type { ISODateString } from '@/types/shared'
import JoinClassModal from '@/views/JoinClassModal.vue'

const subjectsStore = useSubjectsStore()
const $route = useRoute()
const $router = useRouter()

const props = defineProps({
  classId: { type: String, required: false },
  assignmentId: { type: String, required: false },
})

type TeacherClass = TeacherClassForStudentPublic & {
  assignments: Assignment[]
  pastAssignments: Assignment[]
}

export type Assignment = {
  id: string
  classId?: string
  description?: string
  dueDate?: ISODateString
  isRequired: boolean
  minDurationInMinutes?: number
  numberOfSessions?: number
  startDate?: ISODateString
  submittedAt?: ISODateString
  subjectId?: number
  subjectName?: string
  title?: string
  docs?: AssignmentDocumentPublic[]
  className?: string
}

const isLoading = ref<boolean>(true)
const errorMessage = ref<string | undefined>()

const allStudentClasses = ref<TeacherClass[]>([])
const currentClass = computed(() =>
  allStudentClasses.value.find((c) => c.id === props.classId)
)
const shownClasses = computed(() =>
  currentClass.value
    ? [currentClass.value]
    : allStudentClasses.value.filter(hasAnyAssignments)
)
const selectedAssignment = ref<Assignment | undefined>()

const showJoinClassModal = ref<boolean>(false)

const showStudentClassesView = computed(() => !props.assignmentId)
const subjects = computed(() => subjectsStore.subjects)

onMounted(async () => {
  isLoading.value = true
  try {
    const [
      {
        data: { classes },
      },
      {
        data: { assignments },
      },
    ] = await Promise.all([
      NetworkService.getStudentClasses(),
      NetworkService.getStudentAssignments(),
    ])

    allStudentClasses.value = getClassesWithAssignments(classes, assignments)

    await Promise.all(
      assignments.map(async (assignment: Assignment) => {
        const {
          data: { assignmentDocuments },
        } = await NetworkService.getAssignmentDocuments(assignment.id)
        assignment.docs = assignmentDocuments
      })
    )
  } catch (err) {
    errorMessage.value =
      ((err as AxiosError).response?.data as { err?: string })?.err ??
      'Unknown error'
  } finally {
    isLoading.value = false
  }
})

function getClassesWithAssignments(
  classes: TeacherClassForStudentPublic[],
  assignments: Assignment[]
) {
  const classesMap = new Map()
  for (const c of classes) {
    classesMap.set(c.id, { ...c, assignments: [], pastAssignments: [] })
  }

  for (const a of assignments) {
    if (isFutureAssignment(a)) continue

    if (isCurrentAssignment(a)) {
      classesMap.get(a.classId)?.assignments.push(a)
    } else {
      classesMap.get(a.classId)?.pastAssignments.push(a)
    }
  }

  for (const v of classesMap.values()) {
    v.assignments.sort((a: Assignment, b: Assignment) =>
      sortByDueDate(a, b, 'asc')
    )
    v.pastAssignments.sort((a: Assignment, b: Assignment) =>
      sortByDueDate(a, b, 'desc')
    )
  }

  return Array.from(classesMap.values()).sort(
    (a, b) =>
      dayjs(b.createdAt).diff(dayjs(a.createdAt)) ||
      a.name.localeCompare(b.name, undefined, { numeric: true })
  )
}

function isFutureAssignment(a: Assignment) {
  if (!a.startDate) return false
  return dayjs(a.startDate).isAfter(dayjs())
}

function isCurrentAssignment(a: Assignment) {
  return (
    (dayjs(a.dueDate).isSame(dayjs()) || dayjs(a.dueDate).isAfter(dayjs())) &&
    !a.submittedAt
  )
  return
}

function sortByDueDate(
  a: Assignment,
  b: Assignment,
  direction?: 'asc' | 'desc'
) {
  if (direction === 'asc') {
    return dayjs(a.dueDate).diff(dayjs(b.dueDate))
  } else if (direction === 'desc') {
    return dayjs(b.dueDate).diff(dayjs(a.dueDate))
  }
  return 0
}

function optionLabel(teacherClass: TeacherClass) {
  return teacherClass.assignments.length
    ? `${teacherClass.name} (open to-dos)`
    : teacherClass.name
}

const selectedClassId = computed({
  get: () => currentClass.value?.id,
  set: (classId?: string) => {
    $router.replace(classId ? `/classes/${classId}` : '/classes')
  },
})

function hasAnyAssignments(teacherClass?: TeacherClass) {
  if (!teacherClass) return false
  return teacherClass.assignments.length || teacherClass.pastAssignments.length
}

function getAssignmentDueDate(assignment: Assignment) {
  return assignment.dueDate
    ? dayjs(assignment.dueDate).format('MM/DD/YYYY')
    : 'None'
}

function hadCompletedAssignment(assignment: Assignment) {
  return !!assignment.submittedAt
}

function startSession(assignment: Assignment) {
  if (assignment.subjectName) {
    const topicName = subjects.value[assignment.subjectName].topicName
    $router.push(
      `/session/${topicName}/${assignment.subjectName}?assignmentId=${assignment.id}`
    )
    return
  }

  $router.push('/dashboard')
}

function viewAssignment(assignment: Assignment) {
  selectedAssignment.value = assignment
  $router.push(`/classes/${assignment.classId}/assignments/${assignment.id}`)
}

function goToClassesFromAssignmentDetail() {
  const CLASSES_PATH_INDEX = 0
  const backRoute = $route.path.split('/assignments')[CLASSES_PATH_INDEX]
  $router.replace(backRoute)
}

function joinClass() {
  showJoinClassModal.value = true
}
</script>

<template>
  <div class="h-full">
    <join-class-modal
      :closeModal="() => (showJoinClassModal = false)"
      v-if="showJoinClassModal"
    />
    <router-view
      class="assignment-detail-container"
      :assignment="selectedAssignment"
      :startSession="startSession"
      :goBack="goToClassesFromAssignmentDetail"
    />
    <div class="uc-column h-full" v-if="showStudentClassesView">
      <div class="header">
        <h1>My Classes</h1>
        <button
          v-if="allStudentClasses.length"
          class="uc-form-button join-class-btn"
          @click="joinClass()"
          type="button"
        >
          Join a class
        </button>
      </div>

      <div v-if="isLoading" class="uc-row justify-center mt-5">
        <loader></loader>
      </div>

      <div
        v-else-if="errorMessage"
        class="uc-column items-center justify-center h-full"
        data-testid="error-message-container"
      >
        <updog-crying />
        <p class="mt-4">
          Oops, something went wrong. Please refresh the page and try again!
        </p>
        <p>Error: {{ errorMessage }}</p>
      </div>

      <div
        v-else-if="!allStudentClasses.length"
        data-testid="no-classes-container"
        class="no-classes-container"
      >
        <p>You don't have any classes yet!</p>
        <p>Join a class with a class code from your teacher below.</p>
        <button
          class="uc-form-button join-class-btn"
          @click="joinClass()"
          type="button"
        >
          Join a class
        </button>
      </div>
      <div v-else class="uc-column h-full classes-layout">
        <select
          v-model="selectedClassId"
          class="class-select"
          autocomplete="off"
          aria-label="Class"
          data-testid="class-select"
        >
          <option :value="undefined">All classes</option>
          <option
            v-for="teacherClass in allStudentClasses"
            :key="teacherClass.id"
            :value="teacherClass.id"
          >
            {{ optionLabel(teacherClass) }}
          </option>
        </select>
        <section>
          <div class="uc-row items-center">
            <binder-icon />
            <h3 class="ml-2">To-dos</h3>
          </div>
          <div v-for="teacherClass in shownClasses" :key="teacherClass.id">
            <h4 data-testid="class-name">{{ teacherClass.name }}</h4>
            <div
              v-for="assignment in teacherClass.assignments"
              :key="assignment.id"
              class="assignment-card"
              data-testid="current-assignments"
            >
              <div class="uc-row items-center">
                <img
                  v-if="assignment.subjectName"
                  :src="subjects[assignment.subjectName].topicIconLink"
                  class="assignment-task-badge"
                  aria-hidden
                />
                <task-badge v-else class="assignment-task-badge" aria-hidden />
                <div class="uc-column ml-3">
                  <a
                    class="title link"
                    @click="viewAssignment(assignment)"
                    data-testid="current-assignment-title"
                    >{{ assignment.title }}</a
                  >
                  <p
                    class="meta-text"
                    data-testid="current-assignment-due-date"
                  >
                    Due Date:
                    {{ getAssignmentDueDate(assignment) }}
                  </p>
                </div>
              </div>
              <button
                class="outlined"
                @click="startSession(assignment)"
                data-testid="start-session-button"
                type="button"
              >
                Start Session <arrow-icon class="icon" />
              </button>
            </div>

            <h5 v-if="teacherClass.pastAssignments.length" class="mt-4 mb-2">
              Past
            </h5>
            <div
              v-for="assignment in teacherClass.pastAssignments"
              :key="assignment.id"
              class="assignment-card past"
              data-testid="past-assignments"
            >
              <div class="uc-row items-center">
                <div
                  class="assignment-badge-past-status"
                  :class="{ completed: hadCompletedAssignment(assignment) }"
                >
                  <check-icon
                    v-if="hadCompletedAssignment(assignment)"
                    class="icon"
                  />
                  <cross-icon v-else class="icon" />
                </div>
                <div class="uc-column ml-3">
                  <p class="title" data-testid="past-assignment-title">
                    {{ assignment.title }}
                  </p>
                  <p class="meta-text" data-testid="past-assignment-due-date">
                    Due Date: {{ getAssignmentDueDate(assignment) }}
                  </p>
                </div>
              </div>
              <div
                class="assignment-status-text"
                :class="{ completed: hadCompletedAssignment(assignment) }"
                data-testid="past-assignment-status"
              >
                {{
                  hadCompletedAssignment(assignment)
                    ? 'Completed'
                    : 'Incomplete'
                }}
              </div>
            </div>
          </div>
          <div
            v-if="!shownClasses.some(hasAnyAssignments)"
            class="uc-row justify-center"
            data-testid="no-assignments-container"
          >
            You don't have any tasks yet!
          </div>
        </section>
        <aside class="class-list" aria-labelledby="class-list-header">
          <h3 id="class-list-header">Classes</h3>
          <router-link to="/classes" replace>All classes</router-link>
          <router-link
            v-for="teacherClass in allStudentClasses"
            :key="teacherClass.id"
            :to="`/classes/${teacherClass.id}`"
            replace
          >
            {{ teacherClass.name }}
            <activity-dot
              v-if="teacherClass.assignments.length"
              class="dot"
              label="(open to-dos)"
            />
          </router-link>
        </aside>
      </div>
    </div>
  </div>
</template>

<style lang="scss">
.assignment-badge-past-status svg.icon path {
  fill: white;
}
</style>

<style lang="scss" scoped>
$padding-horizontal: 45px;

.assignment-detail-container {
  padding: 30px 45px;
  background-color: #fbfbfc;
}

h1 {
  @include font-category('display-small');
  margin-bottom: 0;
}

.header {
  @include flex-container(row, space-between, center);
  padding: 30px $padding-horizontal;
}

.no-classes-container {
  @include flex-container(column, center, center);
  padding: 0 45px;
  text-align: center;
}

.join-class-btn {
  background-color: $c-success-green;
  width: auto;
  padding: 0 16px;
  font-weight: 500;

  &:hover {
    background-color: darken($c-success-green, 10%);
  }
}
.class-select {
  @include font-category('subheading');
  margin: 0 $padding-horizontal $spacing-sm;
  padding: $spacing-sm;
  border: 1px solid $border-grey;
  border-radius: $radius-md;
  color: $c-soft-black;

  @include breakpoint-above('huge') {
    display: none;
  }
}

.classes-layout {
  @include breakpoint-above('huge') {
    display: grid;
    grid-template-columns: 1fr 28%;
    align-items: start;
    gap: $spacing-lg;
    padding: 0 $padding-horizontal $spacing-lg;
  }
}

section {
  background-color: white;
  height: 100%;
  padding: 30px $padding-horizontal;

  @include breakpoint-above('huge') {
    border-radius: $radius-md;
  }
}

h3 {
  font-size: 20px;
  font-weight: 500;
  margin-bottom: 0;
}

h4 {
  @include font-category('subheading');
  margin: $spacing-lg 0 $spacing-sm;
}

h5 {
  color: #565961;
  font-size: 16px;
  font-weight: 400;
  margin-bottom: 0;
}

.class-list {
  display: none;

  @include breakpoint-above('huge') {
    @include flex-container(column, $align-items: stretch);
    padding: $spacing-sm;
    background-color: white;
    border-radius: $radius-md;
  }

  h3 {
    @include font-category('body');
    margin: $spacing-xs $spacing-sm $spacing-sm;
  }

  a {
    @include flex-container(row, space-between, center);
    gap: $spacing-xs;
    padding: $spacing-sm;
    border-radius: $radius-md;
    color: $c-soft-black;
    text-decoration: none;

    &:hover,
    &.router-link-exact-active {
      background-color: $c-background-blue;
    }

    &.router-link-exact-active {
      font-weight: $font-weight-bold;
    }
  }

  .dot {
    flex: none;
  }
}

.assignment-card {
  @include flex-container(row, space-between, center);
  background-color: white;
  border: 1px solid #d8dee5;
  border-radius: 9px;
  padding: 20px 24px;
  margin-bottom: 1rem;

  &.past {
    background: #f1f3f6;
  }

  .title {
    color: #343440;
    font-size: 20px;
    font-weight: 600;
    margin-bottom: 0;

    &.link:hover {
      color: $c-information-blue;
      cursor: pointer;
      text-decoration: underline;
    }
  }

  .meta-text {
    color: #343440;
    font-size: 14px;
    margin-bottom: 0;
  }
}

button.outlined {
  background-color: white;
  border-radius: 20px;
  border: 1px solid $c-information-blue;
  color: $c-information-blue;
  padding: 10px 30px;

  .icon {
    fill: currentColor;
    height: 16px;
    width: 16px;
  }

  &:hover {
    background-color: lighten($c-information-blue, 50%);
  }
}

.assignment-task-badge {
  height: 45px;
  width: 45px;
}

.assignment-badge-past-status {
  @include flex-container(row, center, center);
  background-color: #abb2bd;
  border-radius: 50%;
  height: 40px;
  padding: 4px;
  width: 40px;

  &.completed {
    background-color: #16d2aa;
  }

  .icon {
    height: 60%;
  }
}

.assignment-status-text {
  color: #666f7d;
  font-size: 20px;
  font-weight: 600;
  padding-right: 70px;

  &.completed {
    color: #16d2aa;
  }
}
</style>
