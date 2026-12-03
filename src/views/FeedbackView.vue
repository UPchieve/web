<template>
  <div class="feedback" ref="feedbackMainContainer">
    <div class="feedback__container">
      <header class="feedback__header-container">
        <h1 class="feedback__header">Session Feedback</h1>
        <template v-if="session?.createdAt">
          <p class="feedback__subheader">
            {{ sessionSubject }} session with {{ sessionPartnerFirstName }}
          </p>
          <p class="feedback__subheader">
            {{ sessionDate }} at {{ sessionTime }}
          </p>
        </template>
      </header>

      <template v-if="completedFeedback">
        <h2 class="feedback__header" v-if="completedFeedback">
          Thank you for your feedback!
        </h2>
        <large-button primary routeTo="/" class="feedback__dashboard-button">
          Take me to the dashboard
        </large-button>
      </template>

      <template v-else>
        <ul class="feedback__questions-list">
          <div>
            <li
              v-for="questionInfo in filteredQuestions"
              :key="questionInfo.questionId"
              :class="{
                'feedback__questions-item': !(
                  questionInfo.questionType === 'radio'
                ),
              }"
            >
              <div
                v-if="
                  isStudent &&
                  isDirectMessagesEnabled &&
                  isOpenFeedbackQuestion(questionInfo.question)
                "
                class="keep-going"
              >
                <div>
                  <h2 class="keep-going__title">Keep the conversation going</h2>
                  <p>
                    You can message {{ sessionPartnerFirstName }} anytime from
                    My Coaches. Ask a follow-up question or share how it went.
                    If they are offline, your message waits for them.
                  </p>
                  <a
                    href="/my-coaches"
                    target="_blank"
                    class="keep-going__link"
                  >
                    Go to My Coaches <external-page />
                  </a>
                </div>
                <example-chat
                  role="img"
                  aria-label="Example conversation with a coach"
                />
              </div>
              <div v-if="questionInfo.headerText">
                <hr />
                <div class="question__section-header">
                  {{ questionInfo.headerText }}
                </div>
              </div>
              <div :id="titleId(questionInfo)" class="question__title">
                {{ questionInfo.question.questionText }}
              </div>
              <div
                v-bind="radioGroupAttrs(questionInfo)"
                :class="{
                  'question__responses-images': isRowOfImages(
                    questionInfo.question
                  ),
                  'question__responses-rating':
                    questionInfo.questionType === 'number-rating',
                  'question__responses-radio':
                    questionInfo.questionType === 'radio',
                  'question__responses-vertical':
                    isHighRatingQuestion(questionInfo.question) ||
                    isGuidelineIssueListQuestion(questionInfo.question),
                  'question__responses-postsession': !(
                    isHighRatingQuestion(questionInfo.question) ||
                    isGuidelineIssueListQuestion(questionInfo.question)
                  ),
                }"
              >
                <div
                  v-if="questionInfo.questionType === 'free response'"
                  class="question__free-response"
                >
                  <div
                    v-if="isOpenFeedbackQuestion(questionInfo.question)"
                    class="question__subtext"
                  >
                    Tell us about your experience. This could be about the app,
                    the session you had, or anything else you want to share. We
                    read every comment and use your ideas to make UPchieve
                    better.
                  </div>
                  <div
                    v-if="isHowFarInSchoolQuestion(questionInfo.question)"
                    class="question__subtext"
                  >
                    There's no right or wrong answer. Just share what feels most
                    true for you right now.
                  </div>
                  <feedback-textarea
                    :id="`${questionInfo.questionId}-free-response`"
                    @input="
                      (responseText) =>
                        updateUserResponse(
                          questionInfo.questionId,
                          null,
                          responseText
                        )
                    "
                  >
                  </feedback-textarea>
                </div>
                <template
                  v-else
                  v-for="(response, index) in questionInfo.question.responses"
                >
                  <survey-image
                    v-if="questionInfo.questionType === 'emoji'"
                    class="question__response question__response-image"
                    :key="`${response.responseId}-image`"
                    :src="response.responseDisplayImage"
                    :label="response.responseText"
                    :questionId="questionInfo.questionId"
                    :responseId="response.responseId"
                    :isSelected="
                      userResponse[questionInfo.questionId].responseId ===
                      response.responseId
                    "
                    @survey-image-click="updateUserResponse"
                  />
                  <survey-chip-option
                    v-else-if="questionInfo.questionType === 'chip'"
                    :key="`${response.responseId}-chip`"
                    :label="response.responseText"
                    :questionId="questionInfo.questionId"
                    :responseId="response.responseId"
                    :isSelected="
                      isMultiselectSelected(
                        questionInfo.questionId,
                        response.responseId
                      )
                    "
                    @chip-click="updateUserResponseMultiselect"
                    class="issue-reason-chip"
                  />
                  <survey-image
                    v-else-if="questionInfo.questionType === 'star'"
                    class="question__response question__response-star"
                    :key="`${response.responseId}-star`"
                    :src="response.responseDisplayImage"
                    :questionId="questionInfo.questionId"
                    :responseId="response.responseId"
                    :isSelected="
                      shouldStarShowSelected(questionInfo.question, response)
                    "
                    @survey-image-click="updateUserResponse"
                  />
                  <survey-radio
                    v-else-if="questionInfo.questionType === 'radio'"
                    class="question__response question__response-boxed question__response-radio"
                    :class="{
                      'question__response-boxed-selected':
                        userResponse[questionInfo.questionId].responseId ===
                        response.responseId,
                    }"
                    :key="`${response.responseId}-radio`"
                    :id="`${questionInfo.questionId}_${response.responseId}`"
                    :radioValue="response.responseId"
                    :name="questionInfo.questionId"
                    :checked="
                      userResponse[questionInfo.questionId].responseId ===
                      response.responseId
                    "
                    :questionId="questionInfo.questionId"
                    :responseId="response.responseId"
                    :label="response.responseText"
                    :isOpenResponseDisabled="true"
                    @survey-radio-input="updateUserResponse"
                  />
                  <survey-checkbox
                    v-else-if="questionInfo.questionType === 'checkbox'"
                    class="question__response question__response-boxed"
                    :class="{
                      'question__response-boxed-selected':
                        isMultiselectSelected(
                          questionInfo.questionId,
                          response.responseId
                        ),
                    }"
                    :key="`${response.responseId}-checkbox`"
                    :id="`${questionInfo.questionId}_${response.responseId}`"
                    :checkboxValue="response.responseId"
                    :name="questionInfo.questionId"
                    :checked="
                      isMultiselectSelected(
                        questionInfo.questionId,
                        response.responseId
                      )
                    "
                    :questionId="questionInfo.questionId"
                    :responseId="response.responseId"
                    :label="response.responseText"
                    @survey-checkbox-input="updateUserResponseMultiselect"
                  />
                  <survey-rate-number
                    v-else-if="questionInfo.questionType === 'number-rating'"
                    class="question__response question__response-numbers"
                    :key="`${response.responseId}-rating`"
                    :src="response.responseDisplayImage"
                    :rating="(index + 1).toString()"
                    :label="index % 2 === 0 ? response.responseText : ''"
                    :questionId="questionInfo.questionId"
                    :responseId="response.responseId"
                    :isSelected="
                      userResponse[questionInfo.questionId].responseId ===
                      response.responseId
                    "
                    @survey-rate-click="updateUserResponse"
                  />
                </template>
              </div>
              <div
                class="response-answer-text"
                v-if="
                  questionInfo.questionType === 'star' &&
                  userResponse[questionInfo.questionId].responseId
                "
              >
                {{ getAnswerToQuestion(questionInfo.question) }}
              </div>
            </li>
          </div>
          <li v-if="volunteerFeedbackForStudentFlag && isSessionVolunteer">
            <div class="question__section-header">
              {{ volunteerFeedbackForStudentFlag.heading }}
            </div>
            <div class="question__title">
              {{ volunteerFeedbackForStudentFlag.question }}
            </div>
            <p class="question__subtext">
              {{ volunteerFeedbackForStudentFlag.subtext }}
            </p>
            <feedback-textarea
              id="volunteer-feedback-for-student"
              class="mt-4"
              @input="(response) => (volunteerFeedbackForStudent = response)"
            />
          </li>
        </ul>

        <p v-if="error" class="feedback__error">{{ error }}</p>

        <large-button
          class="feedback__submit-button"
          :disabled="!hasAnsweredAtLeastOneQuestion() ? true : null"
          primary
          @click="submitFeedback"
        >
          Submit
        </large-button>
        <loader v-if="isSubmitting || isLoading" :overlay="true" />
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeMount, ref, useTemplateRef } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import type { PublicSessionPublic } from '@upchieve/api-contracts/sessions'
import type { SurveyQueryResponsePublic } from '@upchieve/api-contracts/surveys'
import { useUserStore } from '@/stores/user'
import { useSubjectsStore } from '@/stores/subjects'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useAppSidebarStore } from '@/stores/app/sidebar'
import NetworkService from '@/services/NetworkService'
import LargeButton from '@/components/LargeButton.vue'
import { dayjs } from '@/utils/time-utils'
import FeedbackTextarea from '@/components/FeedbackTextarea.vue'
import Loader from '@/components/Loader.vue'
import SurveyRadio from '@/components/Surveys/SurveyRadio.vue'
import SurveyImage from '@/components/Surveys/SurveyImage.vue'
import SurveyRateNumber from '@/components/Surveys/SurveyRateNumber.vue'
import SurveyChipOption from '@/components/Surveys/SurveyChipOption.vue'
import SurveyCheckbox from '@/components/Surveys/SurveyCheckbox.vue'
import ExternalPage from '@/assets/ExternalPage.svg'
import ExampleChat from '@/assets/example-chat.svg'
import { isEmpty } from 'lodash-es'
import { useFeedbackSurvey } from '@/composables/useFeedbackSurvey'
import { EVENTS } from '@/consts'
import AnalyticsService from '@/services/AnalyticsService'
import type { SurveyQuestionDefinition } from '@/services/SurveyService'
import type { SessionUserRole } from '@/types/users'
import type { Uuid } from '@/types/shared'
import {
  isGuidelineIssueListQuestion,
  isHighRatingQuestion,
  isHowFarInSchoolQuestion,
  isOpenFeedbackQuestion,
  isRowOfImages,
  radioGroupAttrs,
  titleId,
} from '@/views/feedback-questions'

// GET /session/:id does not send volunteerId; see isSessionVolunteer
type FeedbackSession = PublicSessionPublic & { volunteerId?: Uuid }

const route = useRoute()
const router = useRouter()
const feedbackMainContainer = useTemplateRef<HTMLElement>(
  'feedbackMainContainer'
)

const {
  userResponse,
  filteredQuestions,
  buildQuestions,
  loadFavoriteCoachStatus,
  buildUserResponse,
  isMultiselectSelected,
  updateUserResponse,
  updateUserResponseMultiselect,
  shouldStarShowSelected,
  hasAnsweredAtLeastOneQuestion,
  getAnswerToQuestion,
  isFavoritingCoach,
  buildSubmissions,
} = useFeedbackSurvey()

const {
  volunteerFeedbackForStudentFlag,
  getStudentPostSessionSurveyNameVariant,
  isDirectMessagesEnabled,
} = storeToRefs(useFeatureFlagsStore())
const { userType, isVolunteer, isStudent, user } = storeToRefs(useUserStore())
const { subjects } = storeToRefs(useSubjectsStore())
const { hide: hideSidebar } = useAppSidebarStore()

const session = ref<FeedbackSession>()
const isLoading = ref(true)
const isSubmitting = ref(false)
const completedFeedback = ref(false)
const surveyDefinition = ref<SurveyQueryResponsePublic>()
const error = ref('')
const volunteerFeedbackForStudent = ref('')

const isSessionVolunteer = computed(
  () => session.value?.volunteerId === user.value.id
)
const sessionPartnerFirstName = computed(() =>
  isVolunteer.value
    ? session.value?.student.firstName
    : session.value?.volunteer.firstName
)
const sessionSubject = computed(() => {
  const subject = session.value?.subTopic
  return subject ? subjects.value[subject]?.displayName : undefined
})
const sessionTime = computed(() => dayjs(session.value?.createdAt).format('LT'))
const sessionDate = computed(() =>
  dayjs(session.value?.createdAt).format('MMMM Do, YYYY')
)
const hasVolunteerFeedbackForStudent = computed(
  () => !isEmpty(volunteerFeedbackForStudent.value)
)

onBeforeMount(async () => {
  hideSidebar()
  const sessionId = route.params.sessionId as string
  const role = userType.value as SessionUserRole
  const [sessionResponse, postsessionAlreadySavedResponse] = await Promise.all([
    NetworkService.getSession(sessionId),
    NetworkService.getPostsessionSurveyResponse(sessionId, role),
  ])

  const loadedSession = sessionResponse.session
  session.value = loadedSession
  if (postsessionAlreadySavedResponse.length > 0) {
    isLoading.value = false
    completedFeedback.value = true
    return
  }
  if (!loadedSession) return

  const postsessionSurveyDefinitionResponse =
    await NetworkService.getPostsessionSurvey(
      loadedSession.subTopic,
      loadedSession.id,
      role
    )
  const survey = postsessionSurveyDefinitionResponse.survey
  surveyDefinition.value = survey
  if (!survey?.survey?.length) {
    await router.replace('/dashboard')
    return
  }

  // the contract marks response ids and text optional, the API always sends them
  const questions = survey.survey as SurveyQuestionDefinition[]
  buildQuestions(questions)
  buildUserResponse(questions)

  if (isStudent.value) {
    await loadFavoriteCoachStatus(loadedSession.volunteer._id)
  }

  if (volunteerFeedbackForStudentFlag.value) {
    AnalyticsService.captureEvent(
      EVENTS.VOLUNTEER_SHOWN_STUDENT_FEEDBACK_QUESTION
    )
  }

  AnalyticsService.captureEvent(EVENTS.POST_SESSION_SURVEY_SHOWN, {
    sessionId: loadedSession.id,
    surveyNameVariant: getStudentPostSessionSurveyNameVariant.value,
  })
  isLoading.value = false
})

function scrollToTop() {
  feedbackMainContainer.value?.scrollIntoView({ behavior: 'smooth' })
}

async function submitFeedback() {
  const currentSession = session.value
  const definition = surveyDefinition.value
  if (isSubmitting.value || !currentSession || !definition) return
  isSubmitting.value = true
  error.value = ''
  const { submissions, hasGivenHighRating } = buildSubmissions()
  const surveyResponse = {
    surveyId: definition.surveyId,
    surveyTypeId: definition.surveyTypeId,
    sessionId: currentSession._id,
    submissions,
    volunteerFeedbackForStudent: hasVolunteerFeedbackForStudent.value
      ? volunteerFeedbackForStudent.value
      : null,
  }
  const favoriteRequest = isFavoritingCoach()
    ? NetworkService.updateFavoriteVolunteerStatus(
        currentSession.volunteer._id,
        {
          isFavorite: true,
          sessionId: currentSession._id,
        }
      ).catch(() => undefined)
    : undefined

  if (hasVolunteerFeedbackForStudent.value) {
    AnalyticsService.captureEvent(
      EVENTS.VOLUNTEER_SUBMITTED_STUDENT_FEEDBACK_QUESTION,
      {
        response: volunteerFeedbackForStudent.value,
        sessionId: currentSession.id,
      }
    )
  }

  const saved = await NetworkService.submitSurvey(surveyResponse).then(
    () => true,
    () => false
  )
  await favoriteRequest

  if (saved) {
    AnalyticsService.captureEvent(EVENTS.POST_SESSION_SURVEY_SUBMITTED, {
      sessionId: currentSession.id,
      surveyNameVariant: getStudentPostSessionSurveyNameVariant.value,
    })
    localStorage.setItem('high-session-rating', String(hasGivenHighRating))
    router.push('/dashboard')
    scrollToTop()
  } else {
    error.value = 'There was an error sending your feedback'
  }
  isSubmitting.value = false
}
</script>

<style lang="scss">
// @note: There are questions above that output html content
//        from a string using v-html.
//        Scoped styles will not apply to content inside v-html,
//        because that HTML is not processed by Vue’s template compiler.
//        All styles here are namespaced under "feedback" to avoid
//        collision/overrides with any global styling
.feedback {
  min-height: 100%;
  width: 100%;
  position: relative;
  vertical-align: middle;
  text-align: center;
  padding: 4em 0;
  background-color: $c-background-grey;

  &__container {
    width: 90%;
    margin: auto;
    background-color: white;
    padding: 2.8em;
    border-radius: 5px;
    text-align: left;

    @include breakpoint-above('medium') {
      max-width: 800px;
    }
  }

  &__header-container {
    margin-bottom: 3em;
  }

  &__header {
    font-weight: $font-weight-medium;
  }

  &__subheader {
    font-size: 22px;
    color: $c-secondary-grey;
    margin: 0;
    font-weight: 500;
  }

  &__questions-list {
    list-style-type: none;
    padding-inline-start: 0;
  }

  &__questions-item {
    margin-bottom: 3em;
  }

  &__question {
    text-align: left;
    @include font-category('heading');

    &-number {
      margin-right: 5px;
    }
  }
  &__subtext {
    text-align: left;
    @include font-category('helper-text');
    color: $c-secondary-grey;
  }

  &__submit-button {
    margin: 0 auto;
  }

  &__dashboard-button {
    margin: 1em 0;
  }

  &__session-goal {
    font-weight: 600;
    color: $c-success-green;
  }

  &__error {
    color: $c-error-red;
  }
}

.question {
  &__section-header {
    font-weight: 600;
    font-size: 22pt;
    margin-top: 30px;
    margin-bottom: 10px;
  }

  &__responses-postsession {
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
  }

  &__responses-vertical {
    width: 100%;
  }

  &__responses-radio {
    padding: 20px;
  }

  &__response-radio {
    width: 45%;
  }

  &__response-boxed {
    border: solid 1px $c-border-grey;
    border-radius: 5px;
    margin: 15px;
    padding: 15px;
    display: flex;
  }

  &__response-boxed-selected {
    background-color: $selected-green;
    border-color: $c-accent;
  }

  &__subtext {
    font-weight: 400;
    font-size: 12px;
    color: $c-secondary-grey;
    margin-top: 10px;
    margin-bottom: 14px;
  }

  &__free-response {
    width: 100%;
  }
}

.keep-going {
  @include flex-container($align-items: center);
  flex-wrap: wrap;
  gap: 2em;
  margin-bottom: 3em;
  padding: 1.5em;
  border-radius: 24px;
  background-color: #f1f5fc;

  > * {
    flex: 1 1 300px;
  }

  &__title {
    font-weight: $font-weight-medium;
    font-size: 20px;
  }

  &__link {
    display: inline-flex;
    gap: 0.5em;
    color: $c-information-blue;
    font-weight: $font-weight-medium;
    text-decoration: underline;
  }
}

.response-answer-text {
  font-size: 18px;
  font-weight: bold;
  text-align: center;
  color: $c-secondary-grey;
}

.issue-reason-chip {
  margin-top: 1em;
  margin-right: 1em;
}

// remove below in student-reach-out feature flag cleanup
.italic {
  font-style: italic;
}

.primary-button {
  &:disabled {
    border: 1px solid $c-border-grey !important;
  }
}

.student-reach-out-container {
  background-color: $c-background-grey;
  border-radius: 5px;
  padding: 1em 0.5em;
}

.student-coach-message {
  margin: 1em 0;
}

.student-coach-message {
  width: 100%;
  height: 120px;
  border: 1px solid $c-border-grey;
  border-radius: 5px;
  padding: 1em;
  resize: none;
  &:focus {
    outline: none;
    border-color: $c-success-green;
  }
}
</style>
