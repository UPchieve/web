<template>
  <div class="session-recap-page">
    <div
      v-if="exclusiveRequest && isVolunteer"
      class="exclusive-request-banner"
    >
      <span class="exclusive-request-banner__text">
        <strong>{{ exclusiveRequest.studentFirstName }}</strong> is requesting a
        <strong>{{ exclusiveRequest.subjectDisplayName }}</strong> session with
        you right now.
      </span>
      <large-button @click="joinExclusiveRequest" variant="primary-blue">
        Join now
      </large-button>
    </div>
    <loader v-if="isLoadingRecap" class="recap-loader" />
    <template v-else>
      <div class="chat-card-editor-container">
        <div class="recap-card">
          <header class="recap-card__header recap-card__header-start-session">
            <h2 class="card-title">Session Recap</h2>
            <large-button
              v-if="progressReport?.id"
              class="recap-card__button"
              @click="handleSessionRequest"
              :showArrow="false"
            >
              Start a {{ session.subject }} session
            </large-button>
          </header>

          <div class="spacing--grid">
            <span class="card-detail__title">Subject:</span>
            <div class="card-detail__sub-container">
              <div class="card-detail">{{ session.subject }}</div>
              <img
                :src="session.topicIconLink"
                :alt="`${session.topic} icon`"
                class="subject-icon card-detail"
              />
            </div>
            <span class="card-detail__title">Time:</span>
            <div class="card-detail">
              {{ getSessionTime(session.createdAt) }}
            </div>
            <span class="card-detail__title">{{
              isVolunteer ? 'Student:' : 'Coach:'
            }}</span>
            <div class="card-detail card-detail__sub-container">
              <div class="card-detail">
                {{
                  isVolunteer
                    ? session.studentFirstName
                    : session.volunteerFirstName
                }}
              </div>
              <favoriting-toggle
                v-if="isStudent"
                :initialIsFavorite="session.isFavorited"
                :volunteerName="session.volunteerFirstName"
                :volunteerId="session.volunteerId"
                class="favoriting-toggle"
              />
            </div>
            <template v-if="canRequestSessionWithSameTutor">
              <span class="card-detail__title"></span>
              <div class="card-detail recap-card__exclusive-cta-cell">
                <request-coach-button
                  :volunteerId="session.volunteerId"
                  :volunteerName="session.volunteerFirstName"
                  :subject="{
                    topicName: session.topic,
                    displayName: session.subject,
                  }"
                  :pastSessionId="session.id"
                  sourceView="session-recap"
                  backText="Session Recap"
                >
                  Start another {{ session.subject }} session with
                  {{ session.volunteerFirstName }}
                </request-coach-button>
              </div>
            </template>
            <template
              v-if="isStudent && isSessionSummaryEnabled && sessionSummary"
            >
              <span
                class="card-detail__title"
                :class="{
                  'card-detail__title--summary-shown': isSummaryShown,
                }"
                >Summary:</span
              >
              <div class="card-detail">
                <span v-if="isSummaryShown">{{ sessionSummary }}</span>
                <large-button
                  v-else
                  @click="handleShowSummary"
                  :showArrow="false"
                >
                  Show summary
                </large-button>
              </div>
            </template>
          </div>
        </div>
        <div v-if="showFeedbackFromStudent">
          <div class="recap-card">
            <header class="recap-card__header recap-card__header-start-session">
              <h2 class="card-title">
                {{
                  isVolunteer
                    ? `Feedback from ${session.studentFirstName}`
                    : 'Your feedback'
                }}
              </h2>
            </header>

            <div v-for="[key, value] in feedbackStarQuestionAnswers" :key="key">
              {{ key }}
              <vue-star-rating
                :rating="value"
                inactive-color="#ffffff"
                active-color="#36d2aa"
                border-color="#36d2aa"
                :read-only="true"
                :border-width="2"
                :star-size="18"
                :padding="1"
                :show-rating="false"
              />
            </div>
          </div>
        </div>
        <template v-if="mobileMode">
          <chat-log
            v-if="!isRecapDmsAvailable"
            class="chat"
            :messages="session.messages as ChatLogMessage[]"
            :studentId="session.studentId"
            :volunteerId="session.volunteerId"
          />
          <div class="chat chat__dms" v-if="isRecapDmsAvailable">
            <div class="chat-header chat__dms-header">
              <div class="chat__dms-avatar-container">
                <component
                  class="chat-header__avatar"
                  :is="isVolunteer ? studentAvatar : volunteerAvatar"
                />
                <div class="chat-header__title">Session Chat</div>
              </div>
              <button class="report-btn" @click="reportSession" type="button">
                Report
              </button>
            </div>
            <session-chat
              v-if="isRecapSessionLoaded"
              class="chat__dms-session-chat"
              :currentSession="recapSession"
              :shouldHideChatSection="false"
              :setHasSeenNewMessage="setHasSeenNewMessage"
              :isInRecap="true"
              :isSocketSessionRoomConnected="socketJoinedRoom"
              :isSessionAlive="isSessionAlive"
            />
          </div>
        </template>
        <dropdown
          v-if="progressReport && progressReport.status === 'complete'"
          :toggleStyles="{
            padding: '1.4em 2em',
            backgroundColor: '#FEDF85',
          }"
          class="progress-report__dropdown"
          @toggled="handleProgressReportToggle"
        >
          <template v-slot:header>
            <p class="progress-report__dropdown-header">
              <span class="progress-report__dropdown-header--insight"
                >Session Review</span
              >
            </p>
          </template>
          <template v-slot:content>
            <div class="progress-report__dropdown-content">
              <separator class="separator" />
              <progress-report-session
                class="progress-report-session"
                v-if="progressReport?.id"
                :progressReport="progressReport"
                :subjectDisplayName="session.subject"
              />
            </div>
          </template>
        </dropdown>
        <div v-if="session.quillDoc" class="document">
          <h2 class="document__title">Doc Editor</h2>
          <div class="document__container">
            <div ref="quillContainer" class="quill-container"></div>
          </div>
        </div>
        <div v-if="session.hasWhiteboardDoc" class="document">
          <h2 class="document__title">Whiteboard</h2>
          <p v-if="loadingWhiteboardError" class="error">
            {{ loadingWhiteboardError }}
          </p>
          <div class="whiteboard-wrapper">
            <transition name="whiteboard-warning">
              <loading-message
                message="Loading the whiteboard"
                class="whiteboard-warning whiteboard-warning--connection"
                v-show="!isConnectedToWhiteboard && !loadingWhiteboardError"
              />
            </transition>
            <div id="zwibbler-container" ref="zwibblerContainer"></div>
          </div>
        </div>
      </div>
      <template v-if="!mobileMode">
        <chat-log
          v-if="!isRecapDmsAvailable"
          :messages="session.messages as ChatLogMessage[]"
          :studentId="session.studentId"
          :volunteerId="session.volunteerId"
        />
        <div class="chat chat__dms" v-if="isRecapDmsAvailable">
          <div class="chat-header chat__dms-header">
            <div class="chat__dms-avatar-container">
              <component
                class="chat-header__avatar"
                :is="isVolunteer ? studentAvatar : volunteerAvatar"
              />
              <div class="chat-header__title">Session Chat</div>
            </div>
            <button
              v-if="!reportSubmitted"
              class="report-btn"
              @click="reportSession"
              type="button"
            >
              Report
            </button>
            <span v-else class="report-btn report-btn--submitted">
              Reported
            </span>
          </div>
          <session-chat
            v-if="isRecapSessionLoaded"
            class="chat__dms-session-chat"
            :currentSession="recapSession"
            :shouldHideChatSection="false"
            :setHasSeenNewMessage="setHasSeenNewMessage"
            :isInRecap="true"
            :isSocketSessionRoomConnected="socketJoinedRoom"
            :isSessionAlive="isSessionAlive"
          />
        </div>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  ref,
  useTemplateRef,
  watch,
} from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import Quill from 'quill'
import Case from 'case'
import type { Delta } from 'quill'
import type { SessionForSessionRecapPublic } from '@upchieve/api-contracts/sessions'
import type { ProgressReportPublic } from '@upchieve/api-contracts/progress-reports'
import type { ChatLogMessage } from '@/types/sessions'
import { useSessionStore } from '@/stores/session'
import { useUserStore } from '@/stores/user'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useDirectMessagesStore } from '@/stores/direct-messages'
import { useAppModalStore } from '@/stores/app/modal'
import { useAppStore } from '@/stores/app'
import { useVolunteerStore } from '@/stores/volunteer'
import { useSessionTranslationsStore } from '@/stores/session-translations'
import { useSocketStore } from '@/stores/socket'
import ChatLog from '@/components/ChatLog.vue'
import FavoritingToggle from '@/components/FavoritingToggle.vue'
import Loader from '@/components/Loader.vue'
import LoadingMessage from '@/components/LoadingMessage.vue'
import ProgressReportSession from '@/components/ProgressReportSession.vue'
import Dropdown from '@/components/Dropdown.vue'
import Separator from '@/components/Separator.vue'
import LargeButton from '@/components/LargeButton.vue'
import RequestCoachButton from '@/components/RequestCoachButton.vue'
import SessionChat from '@/views/SessionView/SessionChat/index.vue'
import StudentIcon from '@/assets/user_avatars/student-icon.svg?skipsvgo'
import VolunteerIcon from '@/assets/user_avatars/volunteer-icon.svg?skipsvgo'
import { EVENTS } from '@/consts'
import AnalyticsService from '@/services/AnalyticsService'
import NetworkService, { isNetworkError } from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import { dayjs } from '@/utils/time-utils'
import type { ZwibblerContext } from '@/types/zwibbler'
import config from '@/config'
import { loadZwibblerScript } from '@/utils/third-party-loader'
import { socket } from '@/socket'

const WHITEBOARD_DIMENSIONS = { width: 1000, height: 2800 }

function camelCaseToQuestion(str: string) {
  const allLowerCaseSentenceWithSpaces = str
    .replace(/([A-Z])/g, ' $1')
    .toLowerCase()
  return `${allLowerCaseSentenceWithSpaces.charAt(0).toUpperCase()}${allLowerCaseSentenceWithSpaces.slice(1)}?`
}

const route = useRoute()
const router = useRouter()
const { mobileMode } = storeToRefs(useAppStore())
const { socketJoinedRoom, isConnected } = storeToRefs(useSocketStore())
const directMessagesStore = useDirectMessagesStore()
const { recapSession } = storeToRefs(directMessagesStore)
const { fetchRecapSessionForDms, fetchUnreadDMs, setRecapSession } =
  directMessagesStore
const {
  isSessionSummaryEnabled,
  isDirectMessagesEnabled,
  isStudentRequestSpecificVolunteerSessionsEnabled,
} = storeToRefs(useFeatureFlagsStore())
const { user, isVolunteer, isStudent, isTeacher } = storeToRefs(useUserStore())
const { hasCooldown, session: currentSession } = storeToRefs(useSessionStore())
const { exclusiveSessions } = storeToRefs(useVolunteerStore())
const { show: showAppModal } = useAppModalStore()

const quillContainer = useTemplateRef<HTMLElement>('quillContainer')
const zwibblerContainer = useTemplateRef<HTMLElement>('zwibblerContainer')

// Empty until the recap loads, and stays empty when the load fails.
const session = ref({} as SessionForSessionRecapPublic)
const loadingWhiteboardError = ref('')
const isConnectedToWhiteboard = ref(false)
const isLoadingRecap = ref(true)
// Session is considered alive when in recap mode
const isSessionAlive = true
const isRecapDmsAvailable = ref(false)
const reportSubmitted = ref(false)
const progressReport = ref<ProgressReportPublic | null>(null)
const sessionSummary = ref('')
const isSummaryShown = ref(false)
const hasSeenNewMessage = ref(false)
let zwibblerCtx: ZwibblerContext | null = null

const studentAvatar = StudentIcon
const volunteerAvatar = VolunteerIcon

const canRequestSessionWithSameTutor = computed(
  () =>
    isStudent.value &&
    isStudentRequestSpecificVolunteerSessionsEnabled.value &&
    !!session.value?.volunteerId &&
    !currentSession.value?.id &&
    !hasCooldown.value
)
const isRecapSessionLoaded = computed(
  () => !!session.value?.id && recapSession.value?.id === session.value.id
)
const feedbackStarQuestionAnswers = computed(() =>
  Object.entries(session.value.feedbackFromStudent ?? {}).map(
    ([key, value]) => [camelCaseToQuestion(key), value] as const
  )
)
const showFeedbackFromStudent = computed(
  () => feedbackStarQuestionAnswers.value.length > 0
)
const exclusiveRequest = computed(
  () =>
    exclusiveSessions.value.find(
      (exclusiveSession) =>
        exclusiveSession.student.id === session.value.studentId &&
        exclusiveSession.requestedVolunteerId === user.value.id
    ) ?? null
)

// Students with direct messages enabled only get the read-only chat log,
// which doesn't mark recap DMs from before the switch as seen. Opening
// the recap counts as reading them so their unread indicators clear.
async function markRecapDmsAsSeen() {
  try {
    if (!session.value?.id || !user.value?.id) {
      return
    }
    await NetworkService.updateSessionLastSeen(session.value.id, user.value.id)
    fetchUnreadDMs()
  } catch (error) {
    LoggerService.noticeError(error)
  }
}

// Recap DMs are only for pairs who can't use direct messages yet
// because the student's direct-messages FF is off
async function canUseDirectMessagesInstead() {
  if (!isDirectMessagesEnabled.value) {
    return false
  }
  if (isStudent.value) {
    return true
  }

  try {
    const { pastStudents } = await NetworkService.getPastStudents()
    const student = pastStudents.find(
      (pastStudent) => pastStudent.studentId === session.value.studentId
    )
    return !!student?.canDirectMessage
  } catch (err) {
    LoggerService.noticeError(err)
    return false
  }
}

function joinExclusiveRequest() {
  if (!exclusiveRequest.value) return
  const { id, type, subTopic } = exclusiveRequest.value
  const path = `/session/${Case.kebab(type)}/${Case.kebab(subTopic)}/${id}`
  router.push(path)
}

function getSessionTime(sessionCreatedAt: string) {
  return dayjs(sessionCreatedAt).format('l, h:mm A')
}

function failedLoadingWhiteboard() {
  loadingWhiteboardError.value =
    'Failed to load the whiteboard. Please try refreshing the page.'
}

function setHasSeenNewMessage(value: boolean) {
  hasSeenNewMessage.value = value
}

function toggleReportSubmitted() {
  reportSubmitted.value = true
}

function reportSession() {
  showAppModal({
    component: 'ReportSessionModal',
    data: {
      showTemplateButtons: false,
      currentSession: recapSession.value,
      source: 'recap',
      toggleReportSubmitted,
    },
  })
}

function joinSocketToRoom() {
  socket.emit('sessions/recap:join', { sessionId: session.value.id })
}

async function getProgressReportForSession() {
  try {
    const response = await NetworkService.getProgressReportForSession(
      session.value.id
    )
    if (typeof response !== 'string' && response.id)
      progressReport.value = response
  } catch (error) {
    LoggerService.noticeError(error)
  }
}

function handleSessionRequest() {
  AnalyticsService.captureEvent(
    EVENTS.PROGRESS_REPORT_SESSION_RECAP_STUDENT_REQUESTED_HELP
  )
  router.push('/session/readingWriting/reading/')
}

function handleProgressReportToggle(isOpen: boolean) {
  if (isOpen)
    AnalyticsService.captureEvent(
      EVENTS.PROGRESS_REPORT_SESSION_RECAP_STUDENT_CLICKED_REPORT,
      {
        sessionId: session.value.id,
      }
    )
}

function handleShowSummary() {
  isSummaryShown.value = true
  AnalyticsService.captureEvent(EVENTS.STUDENT_CLICKED_SHOW_SESSION_SUMMARY, {
    sessionId: session.value.id,
  })
}

function setUpQuill(container: HTMLElement, quillDoc: string) {
  const quillEditor = new Quill(container)
  quillEditor.enable(false)

  let delta: unknown = quillDoc
  // If it's a string, parse once
  if (typeof delta === 'string') delta = JSON.parse(delta)
  // If it was double-encoded, parse again
  if (typeof delta === 'string') delta = JSON.parse(delta)
  quillEditor.setContents(delta as Delta)
}

async function setUpWhiteboard(sessionId: string) {
  try {
    await loadZwibblerScript()
  } catch {
    failedLoadingWhiteboard()
    return
  }
  if (!window.Zwibbler || !zwibblerContainer.value) return
  const ctx = window.Zwibbler.create('zwibbler-container', {
    showToolbar: false,
    showColourPanel: false,
    collaborationServer: `${config.websocketRoot}/whiteboard/recap/${sessionId}`,
    readOnly: true,
  })
  zwibblerCtx = ctx

  // Allow 20 seconds for Zwibbler to retry to get the document from the server otherwise,
  // leave the shared session to have Zwibbler stop connection retries
  setTimeout(() => {
    if (!isConnectedToWhiteboard.value) {
      failedLoadingWhiteboard()
      ctx.leaveSharedSession()
    }
  }, 1000 * 20)

  try {
    await ctx.joinSharedSession(sessionId, false)
  } catch {
    failedLoadingWhiteboard()
  }

  ctx.on('connected', () => {
    if (ctx.getDocumentProperty('useInfiniteWhiteboard')) {
      ctx.setZoom('page')
      ctx.setConfig('allowZoom', true)
    } else {
      ctx.setPaperSize(
        WHITEBOARD_DIMENSIONS.width,
        WHITEBOARD_DIMENSIONS.height
      )
      ctx.setViewRectangle({
        x: 0,
        y: 0,
        // this is the width that is set in Whiteboard.vue for when a user is in a session
        width: 1000,
        // height needs to be non-zero. setViewRectangle seems to properly scale the whiteboard if a width is set
        height: 1,
      })
    }
    ctx.usePanTool()
    isConnectedToWhiteboard.value = true
  })
}

watch(socketJoinedRoom, (val) => {
  if (!val) {
    setTimeout(() => joinSocketToRoom(), 3000)
  }
})

watch(
  [isConnected, () => session.value?.id] as const,
  ([connected, sessionId], [prevConnected, prevSessionId]) => {
    if (
      connected &&
      sessionId &&
      isRecapDmsAvailable.value &&
      (!prevConnected || !prevSessionId || !isRecapDmsAvailable.value)
    )
      joinSocketToRoom()
  }
)

onBeforeUnmount(async () => {
  socket.emit('sessions/recap:leave', { sessionId: session.value.id })
  setRecapSession({})
  await zwibblerCtx?.leaveSharedSession()
  zwibblerCtx?.destroy()
})

async function loadRecap() {
  try {
    isLoadingRecap.value = true
    const response = await NetworkService.getSessionRecap(
      String(route.params.sessionId)
    )
    session.value = response.session
    if (!isTeacher.value)
      useSessionTranslationsStore().loadTranslations(session.value.id)
    isRecapDmsAvailable.value =
      response.isRecapDmsAvailable && !(await canUseDirectMessagesInstead())
    if (isStudent.value && isDirectMessagesEnabled.value) {
      markRecapDmsAsSeen()
    }
    sessionSummary.value = response.summary
    fetchRecapSessionForDms(session.value.id)

    if (isStudent.value) await getProgressReportForSession()
  } catch (error) {
    if (isNetworkError(error) && error.status === 403) {
      router.push('/dashboard')
    }
  } finally {
    isLoadingRecap.value = false
  }

  if (isConnected.value && session.value?.id && isRecapDmsAvailable.value)
    joinSocketToRoom()

  // The divs that contain the editors are not loaded onto the DOM immediately because they
  // have conditions that must consult the `session`. nextTick allows us to execute
  // code on the related DOM elements on the next DOM update cycle
  // TODO: Clean this up so that the whiteboard doesn't rely on nextTick
  nextTick(async () => {
    if (session.value.quillDoc && quillContainer.value) {
      setUpQuill(quillContainer.value, session.value.quillDoc)
    }

    if (session.value.hasWhiteboardDoc) {
      await setUpWhiteboard(session.value.id)
    }
  })
}

loadRecap()
</script>

<style lang="scss" scoped>
.exclusive-request-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 20px;
  margin-bottom: 16px;
  background: #fff8e6;
  border: 1px solid #f3c244;
  border-radius: 6px;
  color: #4d3a00;
  width: 100%;

  &__text {
    flex: 1;
    font-size: 15px;
  }
}

.chat-card-editor-container {
  @include flex-container(column);
  width: 60%;

  @include breakpoint-below('large') {
    width: 100%;
  }
}

.card-title {
  @include font-category('display-small');
}

.session-recap-page {
  padding: 35px;
  height: 100%;
  max-width: 1200px;

  @include breakpoint-above('large') {
    display: flex;
    flex-flow: row wrap;
  }
}

.recap-card {
  background-color: $upchieve-white;
  border-radius: 8px 8px 16px 16px;
  padding: 22px;
  margin-right: 1.8em;
  margin-bottom: 1.8em;

  @include breakpoint-below('large') {
    margin-right: 0;
  }

  &__header {
    @include flex-container(row, space-between, center);

    &-start-session {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 10px;
      align-items: center;
      overflow: hidden;
    }
  }

  &__button {
    background-color: $c-information-blue;
    color: $upchieve-white;

    &:hover {
      background: darken($c-information-blue, 5%);
    }
  }

  &__exclusive-cta-cell {
    margin-top: 1em;
    margin-bottom: 0.5em;
  }
}

.spacing--grid {
  display: grid;
  grid-template-columns: 1fr 2fr;
  align-items: center;
}

.card-detail {
  @include font-category('heading');
  text-align: left;
  margin: 1em 0.5em 0.5em 0.5em;

  &__title {
    font-size: 18px;
    font-weight: 500;
    text-align: left;
    margin: 1em 0.5em 0.5em 0.5em;

    &--summary-shown {
      align-self: flex-start;
    }
  }

  &__sub-container {
    @include flex-container(row, normal, center);
    margin: 0;
  }
}

.chat {
  margin-bottom: 1.8em;
  flex-basis: 40%;

  &-header {
    background-color: $c-information-blue;
    padding: 21px;
    text-align: left;
    display: flex;
    flex-direction: row;
    justify-content: flex-start;
    align-items: center;
    border-radius: 8px 8px 0px 0px;

    &__avatar {
      width: 40px;
      height: 40px;
    }

    &__title {
      font-weight: 600;
      font-size: 18px;
      color: #fff;
      margin-left: 1em;
    }
  }

  &__dms {
    @include flex-container(column);

    &-header {
      @include flex-container(row, space-between, center);
    }

    &-avatar-container {
      @include flex-container(row, space-between, center);
    }

    &-session-chat {
      height: 700px;
      max-height: 700px;
    }
  }
}

.document {
  @include flex-container(column);
  margin-right: 1.8em;
  margin-bottom: 1.8em;
  font-size: 20px;
  height: 500px;
  overflow-y: auto;
  background-color: $upchieve-white;
  padding: 22px;
  border-radius: 8px 8px 16px 16px;

  &__title {
    @include font-category('display-small');
    border-bottom: 2px solid $c-background-grey;
    text-align: left;
    padding-bottom: 0.5em;
  }

  @include breakpoint-below('large') {
    margin-right: 0;
  }

  &__container {
    overflow-y: auto;
    height: 100%;
  }
}

.progress-report__dropdown {
  background-color: $upchieve-white;
  border-radius: 8px;
  margin-bottom: 1.8em;

  &-content {
    padding: 0 2em;
  }

  &-header {
    @include font-category('heading');
    margin-bottom: 0;

    &--insight {
      font-weight: 500;
    }
  }

  @include breakpoint-above('large') {
    margin-right: 1.8em;
  }
}

.progress-report-session {
  padding: 1em 0;
}

.separator {
  border: 1px solid $c-background-grey;
}

.error {
  color: $c-error-red;
  margin: 1em 0;
}

.subject-icon {
  height: 24px;
  width: 24px;
}

.favoriting-toggle {
  width: 18px;
  height: 18px;
}

#zwibbler-container {
  height: 100%;
  width: 100%;
}

.whiteboard-wrapper {
  height: 100%;
  width: 100%;
  position: relative;
}

.recap-loader {
  margin: 0 auto;
}

.report-btn {
  display: block;
  border: none;
  background-color: inherit;
  font-weight: 500;
  cursor: pointer;
  color: #fff;
  padding: 0 5px;
  margin-right: 10px;

  &:hover {
    color: #e8e8e8;
  }

  &--submitted {
    color: $c-disabled-grey;

    &:hover {
      color: $c-disabled-grey;
    }
  }
}
</style>
