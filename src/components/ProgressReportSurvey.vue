<template>
  <div class="progress-survey">
    <div class="progress-survey__container">
      <h1 class="progress-survey__rating-header">Rate your analysis</h1>
      <information-icon
        class="progress-survey__information-icon"
        @mouseover="showMoreInfo = true"
        @mouseleave="showMoreInfo = false"
        @click="showMoreInfo = true"
      />
      <div v-if="showMoreInfo" class="progress-survey__information-text">
        This helps UPbot improve future reviews. If you think your review was
        not accurate or helpful, make sure you leave feedback telling us what we
        can do to improve your experience.
      </div>
    </div>

    <!-- First question -->
    <div class="progress-survey__responses-images">
      <template v-for="response in ratingQuestion?.question.responses">
        <img
          v-if="ratingQuestion.questionType === 'rating' && response.disabled"
          :key="`${response.responseId}-image`"
          :src="response.responseDisplayImage"
          class="progress-survey__responses-image--selected"
          :alt="
            previousSurveyResponse?.response === 'Like' ? 'Liked' : 'Disliked'
          "
        />
        <survey-image
          v-else-if="
            ratingQuestion.questionType === 'rating' && !response.disabled
          "
          class="progress-survey__responses-image"
          :key="`${response.responseId}-image`"
          :src="response.responseDisplayImage ?? ''"
          :questionId="ratingQuestion.questionId"
          :responseId="response.responseId"
          :isSelected="
            userResponse[ratingQuestion.questionId].responseId ===
            response.responseId
          "
          @survey-image-click="updateUserResponse"
        />
      </template>
    </div>

    <modal :backText="''" v-if="showModal">
      <div v-if="step === 1" class="progress-survey__modal">
        <cross-icon class="cross-icon" @click="handleCloseModal" />

        <!-- Second question -->
        <h2 class="progress-survey__chips-header">What was the problem?</h2>
        <div class="progress-survey__chips">
          <survey-chip-option
            v-for="response in whatProblemsQuestion?.question.responses"
            :key="`${response.responseId}-chip`"
            :label="response.responseText"
            :questionId="whatProblemsQuestion.questionId"
            :responseId="response.responseId"
            :isSelected="
              isChipSelected(
                whatProblemsQuestion.questionId,
                response.responseId
              )
            "
            @chip-click="updateUserResponseMultiselect"
            class="progress-survey__chips-chip"
          />
        </div>

        <!-- Third question -->
        <p class="progress-survey__improve-header">
          {{ tellUsMoreTextQuestion.question.questionText }}
        </p>
        <div
          v-for="response in tellUsMoreTextQuestion?.question.responses"
          :key="`${response.responseId}-free-response`"
        >
          <feedback-textarea
            :id="`${tellUsMoreTextQuestion.questionId}_${response.responseId}`"
            @input="
              (responseText) =>
                updateUserResponse(
                  tellUsMoreTextQuestion.questionId,
                  response.responseId,
                  responseText
                )
            "
          >
          </feedback-textarea>
        </div>
        <footer>
          <large-button
            class="progress-survey__button--center progress-survey__button--submit"
            :disabled="!hasAnsweredAtLeastOneQuestion() ? true : null"
            primary
            :showArrow="false"
            @click="submitFeedback"
          >
            Submit
          </large-button>
        </footer>
        <p v-if="error" class="progress-survey__error">{{ error }}</p>
      </div>
      <div
        v-else-if="step === 2"
        class="progress-survey__modal progress-survey__modal--center"
      >
        <updog-hooray class="updog" />
        <p class="progress-survey__thanks-header">
          Thank you for your feedback!
        </p>

        <footer>
          <large-button
            @click="handleCloseModal"
            class="progress-survey__button--center"
            >Close</large-button
          >
        </footer>
      </div>
    </modal>

    <loader v-if="isSubmittingFeedback || isLoading" :overlay="true" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeMount, ref } from 'vue'
import { orderBy, remove } from 'lodash-es'
import type {
  SimpleSurveyResponsePublic,
  SurveyQuestionDefinitionPublic,
  SurveyQueryResponsePublic,
  SurveyResponseDefinitionPublic,
} from '@upchieve/api-contracts/surveys'
import NetworkService from '@/services/NetworkService'
import type { SurveyQuestionSubmission } from '@/services/SurveyService'
import AnalyticsService from '@/services/AnalyticsService'
import LargeButton from '@/components/LargeButton.vue'
import FeedbackTextarea from '@/components/FeedbackTextarea.vue'
import Loader from '@/components/Loader.vue'
import SurveyImage from '@/components/Surveys/SurveyImage.vue'
import SurveyChipOption from '@/components/Surveys/SurveyChipOption.vue'
import Modal from '@/components/Modal.vue'
import CrossIcon from '@/assets/cross.svg'
import InformationIcon from '@/assets/information-question-icon.svg'
import UpdogHooray from '@/assets/updog-hooray.svg'
import { EVENTS } from '@/consts'

type SurveyResponse = SurveyResponseDefinitionPublic & {
  responseId: number
  disabled?: boolean
}
type SurveyQuestion = Omit<SurveyQuestionDefinitionPublic, 'responses'> & {
  responses: SurveyResponse[]
}
type QuestionInfo = {
  questionId: number
  question: SurveyQuestion
  isVisible: boolean
  questionType: string
}
type UserResponse = {
  // an array for the multiselect "what was the problem" question
  responseId: number | number[] | null
  openResponse: string
}

const props = defineProps<{
  progressReportId: string
}>()

const isLoading = ref(true)
const isSubmittingFeedback = ref(false)
const allQuestions = ref<QuestionInfo[]>([])
const error = ref('')
const userResponse = ref<Record<number, UserResponse>>({})
const previousSurveyResponse = ref<SimpleSurveyResponsePublic>()
const showModal = ref(false)
const step = ref(1)
const showMoreInfo = ref(false)
let surveyDefinition: SurveyQueryResponsePublic | undefined

const filteredQuestions = computed(() =>
  allQuestions.value.filter((q) => q.isVisible)
)
const getSelectedRatingImageUrl = computed(() =>
  previousSurveyResponse.value?.response === 'Like'
    ? 'https://cdn.upchieve.org/site-images/thumbs-up-selected.svg'
    : 'https://cdn.upchieve.org/site-images/thumbs-down-selected.svg'
)
const ratingQuestion = computed(() => filteredQuestions.value[0])
const whatProblemsQuestion = computed(() => filteredQuestions.value[1])
const tellUsMoreTextQuestion = computed(() => filteredQuestions.value[2])

onBeforeMount(generateSurvey)

function getQuestionDisplayType(question: SurveyQuestionDefinitionPublic) {
  if (question.questionType === 'multiple choice') {
    if (isRatingReviewQuestion(question)) {
      return 'rating'
    } else if (isWhatProblemsQuestion(question)) {
      return 'chip'
    }
  }
  return question.questionType
}

function isRatingReviewQuestion(question: { questionText: string }) {
  return question.questionText.startsWith('Rate your')
}

function isWhatProblemsQuestion(question: { questionText: string }) {
  return question.questionText.startsWith('What was the problem')
}

function isTellUsMoreQuestion(question: { questionText: string }) {
  return question.questionText.startsWith('Tell us more about the issue')
}

function isLowRatingResponse(responseText: string | undefined) {
  return responseText === 'Dislike'
}

function hasAnsweredAtLeastOneQuestion() {
  const problems =
    userResponse.value[whatProblemsQuestion.value.questionId]?.responseId
  return (
    (Array.isArray(problems) && problems.length > 0) ||
    !!userResponse.value[tellUsMoreTextQuestion.value.questionId]?.openResponse
  )
}

function isChipSelected(questionId: number, responseId: number) {
  const selected = userResponse.value[questionId].responseId
  return Array.isArray(selected) && selected.includes(responseId)
}

async function submitFeedback() {
  if (isSubmittingFeedback.value) return
  isSubmittingFeedback.value = true
  error.value = ''
  const submissions: SurveyQuestionSubmission[] = []

  for (const questionInfo of filteredQuestions.value) {
    const question = questionInfo.question
    const response = userResponse.value[question.questionId]
    if (
      isWhatProblemsQuestion(question) &&
      Array.isArray(response.responseId)
    ) {
      // the answers to what was the problem are multiselect; convert to several single-response answers for saving
      response.responseId.forEach((resp) => {
        submissions.push({
          questionId: Number(question.questionId),
          responseChoiceId: resp,
          openResponse: response.openResponse,
        })
      })
    } else if (response.responseId && !Array.isArray(response.responseId)) {
      submissions.push({
        questionId: Number(question.questionId),
        responseChoiceId: response.responseId,
        openResponse: response.openResponse,
      })
    }
  }

  try {
    if (!surveyDefinition) throw new Error('The survey has not loaded')
    await NetworkService.submitSurvey({
      surveyId: surveyDefinition.surveyId,
      surveyTypeId: surveyDefinition.surveyTypeId,
      progressReportId: props.progressReportId,
      submissions,
    })
    if (showModal.value && step.value === 1) step.value = 2
    generateSurvey()
    AnalyticsService.captureEvent(EVENTS.PROGRESS_REPORT_SURVEY_SUBMITTED)
  } catch (e) {
    error.value = 'There was an error sending your feedback'
    const failure = e as { status?: number; body?: { statusText: string } }
    if (failure.status === 422) {
      error.value = failure.body!.statusText
    }
  }

  isSubmittingFeedback.value = false
}

// builds a default user response to be stored in state that maps a survey question ID to a response map
function buildUserResponse() {
  const response = Object.assign({}, userResponse.value)
  for (const { questionId } of allQuestions.value) {
    response[questionId] = { responseId: null, openResponse: '' }
  }

  userResponse.value = response
}

function updateUserResponseMultiselect(questionId: number, responseId: number) {
  const current = userResponse.value[questionId].responseId
  let currentSelected: number[]
  if (!Array.isArray(current)) {
    // list is currently empty, create it
    currentSelected = [responseId]
  } else if (current.includes(responseId)) {
    // clicked item is already in list; deselect it
    remove(current, (r) => r === responseId)
    currentSelected = current
  } else {
    // clicked item is not in list yet; select it
    current.push(responseId)
    currentSelected = current
  }

  const responseAnswer = {
    [questionId]: Object.assign({}, userResponse.value[questionId], {
      responseId: currentSelected,
    }),
  }
  userResponse.value = Object.assign({}, userResponse.value, responseAnswer)
}

// if question changed is ratings question, show/hide conditional questions that depend on it
function processShouldShowLowRatingQuestions(
  questionId: number,
  responseId: number
) {
  const ratingQuestionDefinition = allQuestions.value
    .map((q) => q.question)
    .find((q) => isRatingReviewQuestion(q))
  if (
    ratingQuestionDefinition &&
    questionId === ratingQuestionDefinition.questionId
  ) {
    const ratingResponse = ratingQuestionDefinition.responses.find(
      (r) => r.responseId === responseId
    )

    const showLowRatingQuestion = isLowRatingResponse(
      ratingResponse?.responseText
    )
    allQuestions.value.forEach((q) => {
      if (
        isWhatProblemsQuestion(q.question) ||
        isTellUsMoreQuestion(q.question)
      ) {
        q.isVisible = showLowRatingQuestion
      }
    })
  }
}

async function updateUserResponse(
  questionId: number,
  responseId: number,
  openResponseText = ''
) {
  processShouldShowLowRatingQuestions(questionId, responseId)

  // clear out responses for all hidden questions so we don't save junk data (change to actually-selected answer will handle re-render)
  allQuestions.value
    .filter((item) => !item.isVisible)
    .forEach((item) => {
      userResponse.value[item.question.questionId] = {
        responseId: null,
        openResponse: '',
      }
    })

  const responseAnswer = {
    [questionId]: Object.assign({}, userResponse.value[questionId], {
      responseId,
      openResponse: openResponseText,
    }),
  }

  userResponse.value = Object.assign({}, userResponse.value, responseAnswer)

  for (const questionInfo of filteredQuestions.value) {
    const question = questionInfo.question
    if (isRatingReviewQuestion(question)) {
      const response = question.responses.find(
        (response) => response.responseId === responseId
      )
      if (!response) return

      if (response.responseText === 'Like') await submitFeedback()
      else if (response.responseText === 'Dislike')
        showModal.value = !showModal.value
    }
  }
}

async function generateSurvey() {
  const replied = await NetworkService.getProgressReportSurveyResponses(
    props.progressReportId
  )
  previousSurveyResponse.value = replied.data.survey.find(
    (survey) => survey.response === 'Like' || survey.response === 'Dislike'
  )

  const response = await NetworkService.getProgressReportSurvey()
  const definition = response.data.survey
  if (!definition) throw new Error('Progress report survey definition missing')
  surveyDefinition = definition

  const questions = definition.survey.map((q): QuestionInfo => {
    const isHiddenOnStart = isWhatProblemsQuestion(q) || isTellUsMoreQuestion(q)

    // the survey endpoint always sends response ids; the contract marks them optional
    let responses = q.responses as SurveyResponse[]
    if (
      isRatingReviewQuestion(q) &&
      previousSurveyResponse.value &&
      previousSurveyResponse.value.response
    ) {
      const previousResponse = previousSurveyResponse.value.response
      responses = responses.map((response) => {
        if (response.responseText === previousResponse)
          return {
            ...response,
            responseDisplayImage: getSelectedRatingImageUrl.value,
            disabled: true,
          }
        else return response
      })
    }

    return {
      questionId: q.questionId,
      question: { ...q, responses },
      isVisible: !isHiddenOnStart,
      questionType: getQuestionDisplayType(q),
    }
  })
  allQuestions.value = orderBy(questions, (q) => q.question.displayPriority)
  buildUserResponse()
  isLoading.value = false
}

function handleCloseModal() {
  // Reset responses when closed
  buildUserResponse()
  showModal.value = false
  step.value = 1
}
</script>

<style lang="scss">
.progress-survey__responses-image {
  & img {
    margin: 0 !important;
    height: 50px !important;
    width: 50px !important;
  }
}
</style>

<style lang="scss" scoped>
.progress-survey {
  &__container {
    @include flex-container(row, initial, center);
    position: relative;
  }

  &__information-icon {
    margin-left: 0.4em;
    height: 20px;
    width: 20px;

    &:hover {
      cursor: pointer;
    }
  }

  &__information-text {
    position: absolute;
    background-color: $upchieve-white;
    padding: 1.6em;
    width: 260px;
    z-index: 10;
    border-radius: 18px;
    font-size: 14px;
    left: 0px;
    top: -200px;
    border: 1px solid $c-border-grey;

    @include breakpoint-above('small') {
      width: 300px;
      right: -20px;
      top: -140px;
    }

    @include breakpoint-above('small') {
      width: 400px;
    }

    &-bold {
      font-weight: 600;
    }
  }

  &__rating-header {
    font-size: 14px;
    margin-bottom: 0;
  }

  &__responses-images {
    margin-top: 0.4em;
    @include flex-container(row, flex-start, center);

    @include breakpoint-above('huge') {
      @include flex-container(row, center, center);
    }
  }

  &__responses-image--selected {
    height: 50px;
    width: 50px;
  }

  &__chips {
    &-header {
      font-size: 18px;
      font-weight: 600;
      text-align: left;
    }

    @include flex-container(row, initial, center);
    flex-wrap: wrap;

    &-chip {
      margin-top: 1em;
      margin-right: 1em;
    }
  }

  &__improve-header {
    text-align: left;
    margin-top: 1.4em;
    margin-bottom: 0;
  }

  &__button {
    &--center {
      margin: 1em auto;
    }

    &--submit {
      width: 60%;
      background-color: $c-information-blue;
      &:hover {
        background: darken($c-information-blue, 5%);

        &:disabled {
          background: $c-background-grey;
        }
      }
    }
  }

  &__modal {
    @include flex-container(column);
    &--center {
      @include flex-container(column, center, center);
    }
  }

  &__thanks-header {
    font-weight: 500;
  }

  &__error {
    color: $c-error-red;
  }
}

.updog {
  width: 160px;
  height: 160px;
}

.cross-icon {
  width: 18px;
  margin-right: 1em;
  margin-left: auto;

  &:hover {
    cursor: pointer;
  }

  @include breakpoint-above('medium') {
    margin-bottom: initial;
    margin-right: initial;
    margin-left: auto;
  }
}
</style>
