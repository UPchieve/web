<template>
  <div class="assignment-container">
    <div class="loader-container" v-if="isLoading">
      <loader />
    </div>
    <div v-else>
      <h1 class="assignment-header">
        <AssignmentIcon class="assignment-icon" /><span>{{
          assignmentInfo.title
        }}</span>
      </h1>
      <div class="assignment-info">
        <button
          type="button"
          class="student-completion-btn"
          @click="openStudentCompletionModal"
          data-testid="student-completion"
        >
          Student Completion {{ completedStudents }}/{{ totalStudents }}
        </button>
        <div class="dates-container">
          <span
            ><Calendar class="calendar-icon" /><strong class="bold-text"
              >Start date:</strong
            >
            {{ startDate }}</span
          >
          <span
            ><strong class="bold-text">Due date:</strong> {{ dueDate }}</span
          >
        </div>
        <div class="tutoring-sessions-container">
          <p>
            <strong class="bold-text">Tutoring Sessions:</strong>
            {{ assignmentInfo.numberOfSessions }}
            {{ plural(assignmentInfo.numberOfSessions ?? 0, 'Session') }}
            Required, {{ assignmentInfo.minDurationInMinutes }}
            {{ plural(assignmentInfo.minDurationInMinutes ?? 0, 'minute') }} per
            session
          </p>
        </div>
        <div v-if="assignmentDocs.length" class="assignment-uploads-container">
          <p>
            <strong class="bold-text">Assignment Documents:</strong>
          </p>
          <div class="documents-list">
            <div
              v-for="doc in assignmentDocs"
              :key="doc.name"
              class="document-item"
            >
              <a :href="doc.url" target="_blank" class="document-link">
                {{ doc.name }}
              </a>
            </div>
          </div>
        </div>
      </div>
      <div class="line-break"></div>
      <div class="instructions">
        <h2 class="instructions-header">
          <strong class="bold-text">Instructions for Students/Tutors: </strong>
        </h2>
        <p data-testid="description-text" class="instructions-text">
          {{ assignmentInfo.description || `No instructions provided.` }}
        </p>
      </div>
      <div v-if="isGettingStarted" class="teacher-notes">
        <h2 class="instructions-header">
          <strong class="bold-text"
            >Notes for teachers (Not shown to students):</strong
          >
        </h2>
        <div class="instructions-text">
          <h3 class="teacher-notes-text-headers">Before Class</h3>
          <ul>
            <li>
              <b>Review the demo video: </b
              ><button
                type="button"
                @click="goToYoutubeVideo"
                class="link-text"
              >
                This video
              </button>
              explains how and why to use UPchieve to your students.
            </li>
            <li>
              <b>Check the assignment: </b>On your Class page, open the “Getting
              Started with UPchieve” assignment and set your subject, start
              date, and due date. Remember to review the student instructions
              and make it relevant for your class!
            </li>
            <li>
              <b>Share your class: </b>
              Post your
              <button type="button" @click="copyURL" class="link-text">
                <span class="class-link">unique class link </span
                ><CopyIcon class="copy-icon" />
              </button>
              to your google classroom (or similar tool) so your students can
              join your class.
            </li>
          </ul>
          <h3 class="teacher-notes-text-headers">During Class (~15 minutes)</h3>
          <ul>
            <li>
              <b>Play the video: </b>Feel free to pause as needed! Students will
              join your class and find their assignment as they follow along
              with the steps in the video.
            </li>
            <li>
              <b>Do your first session together: </b>Students can try UPchieve
              using the “Getting Started with UPchieve” assignment. Share with
              your students that UPchieve is designed for out of school usage,
              so not to worry if they don't get matched today. It'll be much
              quicker after school!
            </li>
          </ul>
          <h3 class="teacher-notes-text-headers">After Class</h3>
          <ul>
            <li>
              <b>Check progress: </b>Visit your Class Details page to track your
              students' usage.
            </li>
            <li>
              <b>Encourage continued use: </b>Create additional assignments to
              make sure students are getting 1-on-1 help on the content they
              need support with.
            </li>
            <li>
              <b>Make it meaningful: </b>Add motivation for your students by
              giving them credit, extra credit, or opportunities to revise work
              by using UPchieve.
            </li>
            <li>
              <b>Celebrate success: </b>Students using UPchieve see improvements
              in homework, test scores, and grades!
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, ref, toValue, type MaybeRefOrGetter } from 'vue'
import { useRoute } from 'vue-router'
import { useAppModalStore } from '@/stores/app/modal'
import { EVENTS } from '@/consts'
import NetworkService from '@/services/NetworkService'
import AssignmentIcon from '@/assets/AssignmentIcon.svg'
import Calendar from '@/assets/calendar.svg'
import { dayjs } from '@/utils/time-utils'
import { plural } from '@/utils/plural'
import Loader from '@/components/Loader.vue'
import { useClipboard } from '@vueuse/core'
import { toastController } from '@ionic/vue'
import CopyIcon from '@/assets/copy-icon.svg'
import AnalyticsService from '@/services/AnalyticsService'
import LoggerService from '@/services/LoggerService'
import type {
  AssignmentDocumentPublic,
  AssignmentPublic,
  StudentAssignmentSubmissionPublic,
} from '@upchieve/api-contracts/assignments'
import type { TeacherAssignmentPublic } from '@/types/assignments'
import type { TeacherClassPublic } from '@/types/teachers'

// TODO: Reuse for student assignment view as well.

type AssignmentWithCompletions = TeacherAssignmentPublic & {
  studentAssignments?: StudentAssignmentSubmissionPublic[]
}

const classData =
  inject<MaybeRefOrGetter<TeacherClassPublic | undefined>>('classData')
const assignments =
  inject<MaybeRefOrGetter<AssignmentWithCompletions[] | undefined>>(
    'assignments'
  )

const route = useRoute()
const { show: showAppModal } = useAppModalStore()

const isLoading = ref(true)
const assignmentInfo = ref<Partial<AssignmentPublic>>({})
const startDate = ref('')
const dueDate = ref('')
const assignmentDocs = ref<AssignmentDocumentPublic[]>([])
const isGettingStarted = ref<boolean | undefined>(false)

const assignmentId = computed(() => String(route.params.assignmentId))
const assignment = computed(() =>
  toValue(assignments)?.find((a) => a.id === assignmentId.value)
)
const studentAssignments = computed(
  () => assignment.value?.studentAssignments ?? []
)
const totalStudents = computed(() => studentAssignments.value.length)
const completedStudents = computed(
  () =>
    studentAssignments.value.filter((student) => !!student.submittedAt).length
)

async function copyURL() {
  const { copy } = useClipboard()
  copy(`https://app.upchieve.org/join-class/${toValue(classData)?.code}`)

  const toast = await toastController.create({
    message: 'Your unique class link has been copied!',
    color: 'light',
    duration: 2000,
    position: 'top',
  })
  await toast.present()
  AnalyticsService.captureEvent(
    EVENTS.TEACHER_CLICKED_GETTING_STARTED_ASSIGNMENT_CLASS_LINK,
    {
      isGettingStartedAssignment: true,
    }
  )
}

function goToYoutubeVideo() {
  window.open('https://www.youtube.com/watch?v=IjK1SjHAtlc', '_blank')
  AnalyticsService.captureEvent(
    EVENTS.TEACHER_CLICKED_GETTING_STARTED_ASSIGNMENT_VIDEO,
    {
      isGettingStartedAssignment: true,
    }
  )
}

async function getAssignmentDocuments(id: string) {
  const { assignmentDocuments } =
    await NetworkService.getAssignmentDocuments(id)
  return assignmentDocuments
}

async function getAssignmentDetails(id: string) {
  try {
    const { assignment } = await NetworkService.getAssignmentById(id)
    assignmentDocs.value = await getAssignmentDocuments(assignmentId.value)
    return assignment
  } catch (err) {
    LoggerService.noticeError(err)
    return undefined
  } finally {
    isLoading.value = false
  }
}

function openStudentCompletionModal() {
  showAppModal({
    component: 'StudentCompletionModal',
    data: {
      studentCompletion: studentAssignments.value,
    },
  })
}

async function load() {
  const info = await getAssignmentDetails(assignmentId.value)
  if (!info) return
  assignmentInfo.value = info
  startDate.value = dayjs(info.startDate).format('MM/DD/YYYY')
  dueDate.value = dayjs(info.dueDate).format('MM/DD/YYYY')
  isGettingStarted.value = info.isGettingStartedAssignment

  AnalyticsService.captureEvent(EVENTS.TEACHER_VIEWED_ASSIGNMENT, {
    isGettingStartedAssignment: isGettingStarted.value,
  })
}
load()
</script>

<style lang="scss" scoped>
h1 {
  font-size: 24px;
  margin-bottom: 0;
}

.assignment-header {
  @include flex-container(row, flex-start, center);
}

.assignment-icon {
  height: 40px;
  margin-right: 12px;
  width: 40px;
}

.assignment {
  color: #666f7d;
  font-size: 14px;
}

.calendar-icon {
  height: 16px;
  margin-right: 4px;
}

.bold-text {
  font-weight: 500;
}

.assignment-info,
.instructions,
.line-break,
.teacher-notes {
  margin-left: 3em;
}

.instructions-header {
  font-weight: bolder;
  font-size: 16px;
}

.instructions-text {
  white-space: pre-wrap;

  .teacher-notes-text-headers {
    font-size: 16px;
    color: $c-secondary-grey;
  }
}

.teacher-notes {
  background-color: lighten($c-success-green, $amount: 45%);
  padding: 16px;
  border-radius: 8px;
  border: 3px solid $c-success-green;
}

.dates-container {
  @include flex-container(row, flex-start);
  gap: 2em;
  margin-bottom: 1em;
}

.assignment-info {
  border-bottom: solid 2px #d9d9d9;
  margin-bottom: 1em;
}

.student-completion-btn {
  padding: 0;
  margin: 0.8rem 0;
  color: $c-information-blue;
  font-weight: 500;
}

.assignment-uploads-container {
  @include flex-container(row, flex-start, center);
}

.documents-list {
  margin-left: 8px;
  margin-bottom: 16px;
}

.document-link {
  color: $c-information-blue;
  cursor: pointer;
  text-decoration: underline;
  font-size: 14px;

  &:hover {
    color: darken($c-information-blue, 10%);
  }
}

.loader-container {
  @include flex-container(column, center, center);
  margin-top: 24px;
}

.link-text {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: $c-information-blue;
  padding: 0;

  .copy-icon {
    width: 16px;
    height: 16px;
  }

  .class-link {
    font-weight: 600;
  }
}
</style>
