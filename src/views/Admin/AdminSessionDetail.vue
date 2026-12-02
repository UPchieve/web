<template>
  <div v-if="session?._id" class="session-detail">
    <div class="page-control__button" data-testid="back" @click="goBack">
      <span>← Back</span>
    </div>
    <div class="session-detail__title">{{ session.subTopic }} session</div>
    <div class="session-detail__subtitle">ID: {{ session._id }}</div>

    <session-flags :flags="session.reviewReasons" />

    <section class="session-detail__section" v-if="session.toReview">
      <h3 class="session-detail__section-title">Review Session</h3>
      <p v-if="reviewError" class="error" data-testid="review-error">
        There was an issue submitting your review for this session.
      </p>

      <div class="uc-form-checkbox">
        <input
          id="session-detail__review"
          type="checkbox"
          data-testid="review-checkbox"
          @click="toggleReviewedSession($event)"
        />
        <label
          class="session-detail__review-label"
          for="session-detail__review"
        >
          Reviewed session
        </label>
      </div>
    </section>

    <separator class="separator" />

    <div v-if="session.student" class="session-detail__section">
      <div class="session-detail__section-title">Student</div>
      <user-preview :user="session.student" />
    </div>
    <div v-if="session.volunteer" class="session-detail__section">
      <div class="session-detail__section-title">Volunteer</div>
      <user-preview :user="session.volunteer" />
    </div>
    <div class="session-detail__section">
      <div class="session-detail__section">
        <div class="session-detail__section-title">Started</div>
        <div>{{ createdAt }}</div>
        <div v-if="session.userAgent" class="session-detail__section--device">
          <div data-testid="device">
            {{ devicePlatform }} - {{ session.userAgent.device }}
          </div>
          <div>
            {{ session.userAgent.browser }}:
            {{ session.userAgent.browserVersion }}
          </div>
          <div>
            {{ session.userAgent.operatingSystem }}:
            {{ session.userAgent.operatingSystemVersion }}
          </div>
        </div>
      </div>
    </div>
    <div v-if="session.volunteer" class="session-detail__section">
      <div class="session-detail__section-title">Volunteer joined</div>
      <div>{{ volunteerJoinedAt }}</div>
    </div>
    <div v-if="endedAt" class="session-detail__section">
      <div class="session-detail__section-title" data-testid="ended-by">
        Ended by {{ endedBy }}
      </div>
      <div>{{ endedAt }}</div>
    </div>
    <div class="session-detail__section">
      <div class="session-detail__section-title">Notifications</div>
      <router-link :to="`/admin/sessions/${session._id}/notifications`"
        >{{
          session.notifications ? session.notifications.length : 0
        }}
        sent</router-link
      >
      <div v-if="session.reportReason" class="session-detail__section">
        <div class="session-detail__section-title">Report Reason</div>
        <div>{{ session.reportReason }}</div>
      </div>
      <div v-if="session.reportMessage" class="session-detail__section">
        <div class="session-detail__section-title">Report Message</div>
        <div>{{ session.reportMessage }}</div>
      </div>
    </div>
    <div
      v-if="session.messages.length"
      class="session-detail__section session-detail__section--chat"
    >
      <div class="session-detail__section-title">
        Chat log ({{ session.messages.length }})
      </div>
      <chat-log
        :messages="session.messages"
        :student="session.student"
        :volunteer="session.volunteer"
      />
    </div>
    <div
      v-if="legacyStudentFeedback"
      class="session-detail__section session-detail__section--feedback"
    >
      <div class="session-detail__section-title">Student feedback</div>
      <feedback-preview
        :feedback="legacyStudentFeedback"
        :userType="'student'"
      />
    </div>
    <div
      v-if="legacyVolunteerFeedback"
      class="session-detail__section session-detail__section--feedback"
    >
      <div class="session-detail__section-title">Volunteer feedback</div>
      <feedback-preview
        :feedback="legacyVolunteerFeedback"
        :userType="'volunteer'"
      />
    </div>
    <div
      v-if="presessionSurvey"
      class="session-detail__section session-detail__section--feedback"
    >
      <div class="session-detail__section-title">Student Presession Survey</div>
      <survey-response-preview :response="presessionSurvey" />
    </div>
    <div
      v-if="studentPostsessionSurvey"
      class="session-detail__section session-detail__section--feedback"
    >
      <div class="session-detail__section-title">
        Student Postsession Survey
      </div>
      <survey-response-preview :response="studentPostsessionSurvey" />
    </div>
    <div
      v-if="volunteerPostsessionSurvey"
      class="session-detail__section session-detail__section--feedback"
    >
      <div class="session-detail__section-title">
        Volunteer Postsession Survey
      </div>
      <survey-response-preview :response="volunteerPostsessionSurvey" />
    </div>
    <div v-if="session.photos?.length" class="session-detail__section">
      <div class="session-detail__section-title">Photos</div>
      <img
        v-for="(image, index) in session.photos"
        :key="index"
        :src="image"
        class="session-detail__section--image"
        alt="a photo posted by student in the session"
      />
    </div>
    <div
      v-if="isDocEditorSession"
      class="session-detail__section session-detail__section--document"
    >
      <h2 class="session-detail__section-title">Document</h2>
      <div ref="quillContainer" class="quill-container"></div>
    </div>
    <div
      v-if="isWhiteboardSession"
      class="session-detail__section session-detail__section--whiteboard"
    >
      <h2 class="session-detail__section-title">Whiteboard</h2>
      <p
        v-if="loadingWhiteboardError"
        class="error"
        data-testid="whiteboard-error"
      >
        {{ loadingWhiteboardError }}
      </p>
      <div id="zwibbler-container" ref="zwibblerContainer"></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { AdminSessionPublic } from '@upchieve/api-contracts/sessions'
import { dayjs } from '@/utils/time-utils'
import NetworkService from '@/services/NetworkService'
import UserPreview from '@/components/Admin/UserPreview.vue'
import ChatLog from '@/components/Admin/ChatLog/index.vue'
import FeedbackPreview from '@/components/Admin/FeedbackPreview.vue'
import SurveyResponsePreview from '@/components/Admin/SurveyResponsePreview.vue'
import Quill, { type Op } from 'quill'
import SessionFlags from '@/components/Admin/SessionFlags.vue'
import Separator from '@/components/Separator.vue'
import config from '@/config'
import { loadZwibblerScript } from '@/utils/third-party-loader'
import { SESSION_TOOL_TYPES } from '@/consts'
import type { ZwibblerContext } from '@/types/zwibbler'

type QuillDelta = { ops?: Op[] }

const CHUNK_SIZE = 1000
const TIME_FORMAT = 'l, h:mm:ss a'

const route = useRoute()
const router = useRouter()

const session = ref<AdminSessionPublic | null>(null)
const reviewError = ref(false)
const loadingWhiteboardError = ref('')
const quillContainer = useTemplateRef<HTMLElement>('quillContainer')
const zwibblerContainer = useTemplateRef<HTMLElement>('zwibblerContainer')

let zwibblerCtx: ZwibblerContext | null = null

const createdAt = computed(() =>
  dayjs(session.value?.createdAt).format(TIME_FORMAT)
)
const volunteerJoinedAt = computed(() =>
  dayjs(session.value?.volunteerJoinedAt).format(TIME_FORMAT)
)
const endedAt = computed(() => {
  if (!session.value?.endedAt) return null
  return dayjs(session.value.endedAt).format(TIME_FORMAT)
})
const endedBy = computed(() => {
  const current = session.value
  if (!current) return 'System or Admin'
  const isStudent = current.endedBy === current.student.id
  const isVolunteer = current.endedBy === current.volunteer?.id
  if (!current.endedBy || (!isStudent && !isVolunteer)) return 'System or Admin'
  return isStudent
    ? `${current.student.firstName} (Student)`
    : `${current.volunteer?.firstName} (Volunteer)`
})
// pre-context sharing feedback
const legacyStudentFeedback = computed(() =>
  session.value?.feedbacks &&
  (session.value.feedbacks.studentTutoringFeedback ||
    session.value.feedbacks.studentCounselingFeedback)
    ? session.value.feedbacks
    : null
)
// pre-context sharing feedback
const legacyVolunteerFeedback = computed(() =>
  session.value?.feedbacks?.volunteerFeedback ? session.value.feedbacks : null
)
const presessionSurvey = computed(
  () => session.value?.surveyResponses?.presessionSurvey || null
)
const studentPostsessionSurvey = computed(
  () => session.value?.surveyResponses?.studentPostsessionSurvey || null
)
const volunteerPostsessionSurvey = computed(
  () => session.value?.surveyResponses?.volunteerPostsessionSurvey || null
)
const devicePlatform = computed(() => {
  const userAgent = session.value?.userAgent
  if (
    userAgent?.browser === 'Chrome WebView' ||
    userAgent?.browser === 'WebKit'
  )
    return 'Mobile app'

  if (userAgent?.device === 'Apple' || userAgent?.operatingSystem === 'Android')
    return 'Mobile web'

  return 'Desktop'
})
const isWhiteboardSession = computed(
  () => session.value?.toolType === SESSION_TOOL_TYPES.WHITEBOARD
)
const isDocEditorSession = computed(
  () => session.value?.toolType === SESSION_TOOL_TYPES.DOCUMENT_EDITOR
)

function parseQuillDoc(quillDoc: string | undefined): QuillDelta {
  let delta: string | QuillDelta | undefined = quillDoc
  // If it's a string, parse once
  if (typeof delta === 'string') delta = JSON.parse(delta)
  // If it was double-encoded, parse again
  if (typeof delta === 'string') delta = JSON.parse(delta)
  if (delta === undefined || delta === null)
    throw new TypeError('Session has no quillDoc')
  return delta as QuillDelta
}

function setQuillContentInChunks(editor: Quill, delta: QuillDelta) {
  for (const op of delta.ops ?? []) {
    if (typeof op.insert === 'string') {
      const text = op.insert

      for (let i = 0; i < text.length; i += CHUNK_SIZE) {
        const chunk = text.substring(i, i + CHUNK_SIZE)
        editor.insertText(editor.getLength(), chunk)
      }
    }
  }
}

async function setUpZwibbler(current: AdminSessionPublic) {
  try {
    await loadZwibblerScript()
  } catch {
    loadingWhiteboardError.value = 'Failed to load the whiteboard.'
    return
  }
  if (!window.Zwibbler || !zwibblerContainer.value) return
  const ctx = window.Zwibbler.create('zwibbler-container', {
    showToolbar: false,
    showColourPanel: false,
    collaborationServer: `${config.websocketRoot}/whiteboard/admin/{name}`,
    readOnly: true,
  })
  zwibblerCtx = ctx

  try {
    await ctx.joinSharedSession(current.id, false)
  } catch {
    loadingWhiteboardError.value = 'Failed to load the whiteboard.'
  }

  ctx.on('connected', () => {
    if (ctx.getDocumentProperty('useInfiniteWhiteboard')) {
      ctx.setZoom('page')
      ctx.setConfig('allowZoom', true)
    } else {
      try {
        ctx.setViewRectangle(ctx.getBoundingRectangle(ctx.getAllNodes()))
      } catch {
        ctx.setViewRectangle({ x: 0, y: 0, width: 1, height: 1 })
      }
    }
    ctx.usePanTool()
  })
}

async function loadSession() {
  const {
    data: { session: loaded },
  } = await NetworkService.adminGetSession(String(route.params.sessionId))
  session.value = loaded

  // Set quill document after the DOM has been updated to show session div
  nextTick(async () => {
    if (isDocEditorSession.value && quillContainer.value) {
      const quillEditor = new Quill(quillContainer.value)
      quillEditor.enable(false)
      setQuillContentInChunks(quillEditor, parseQuillDoc(loaded.quillDoc))
    }

    if (isWhiteboardSession.value) {
      await setUpZwibbler(loaded)
    }
  })
}

async function toggleReviewedSession(event: Event) {
  if (!(event.target instanceof HTMLInputElement) || !session.value) return
  const { checked } = event.target
  reviewError.value = false
  const sessionId = session.value._id
  const data = { reviewed: checked, toReview: !checked }

  try {
    await NetworkService.adminUpdateSession(sessionId, data)
  } catch {
    reviewError.value = true
  }
}

function goBack() {
  router.go(-1)
}

loadSession()

onBeforeUnmount(async () => {
  await zwibblerCtx?.leaveSharedSession()
  zwibblerCtx?.destroy()
})
</script>

<style lang="scss" scoped>
.session-detail {
  max-width: 800px;
  background: #fff;
  margin: 10px;
  padding: 20px 15px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  border-radius: 8px;

  @include breakpoint-above('medium') {
    padding: 40px;
    margin: 40px;
  }

  &__title {
    text-transform: capitalize;
    font-size: 24px;
    margin-top: 20px;
  }

  &__subtitle {
    color: $c-secondary-grey;
    font-size: 18px;
    margin-bottom: 20px;
  }

  &__section {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    margin: 10px 0;
    font-size: 20px;

    &--chat {
      margin: 20px 0 40px;
    }

    &--feedback {
      margin-bottom: 20px;
    }

    &--image {
      width: 60%;
    }

    &--device {
      text-align: left;
      font-size: 14px;
      padding: 5px 10px;
      margin: 5px 0;
      border-left: solid #ececec 5px;
    }

    &--document {
      height: 500px;
      overflow-y: auto;
    }
  }

  &__review-label {
    @include font-category('helper-text');
    font-weight: 600;
  }

  &__section-title {
    color: $c-secondary-grey;
    font-size: 16px;
  }
}

.back-button {
  display: inline-flex;
  color: #417db1;
  border-radius: 20px;
  padding: 5px 15px;
  cursor: pointer;

  &:hover {
    text-decoration: none;
    background: #f7fcfe;
  }
}

#zwibbler-container {
  height: 500px;
  width: 500px;
}

.uc-form-checkbox {
  margin: 0.5em 0;
}

.page-control__button {
  display: inline-flex;
  align-items: center;
  color: #417db1;
  border-radius: 20px;
  padding: 5px 15px;
  cursor: pointer;

  &:hover {
    background: #f7fcfe;
  }
}

.separator {
  margin: 2em 0;
}

.error {
  color: $c-error-red;
  margin: 1em 0;
}
</style>
