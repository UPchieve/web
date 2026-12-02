<template>
  <div class="survey-container">
    <span
      class="cross-icon-click-container"
      @click="cancel()"
      data-testid="survey-container"
    >
      <cross-icon class="cross-icon" />
    </span>
    <div class="presession-survey">
      <div class="presession-survey__title">Tell us about your request</div>
      <div class="presession-survey__subtitle">
        This will give your coach the info they need to help you.
      </div>
      <stepper
        v-if="survey.length"
        :totalSteps="survey.length + (hasSubjectSelection ? 1 : 0)"
        :currentStep="currentStep + (hasSubjectSelection ? 1 : 0)"
        class="stepper"
      />
      <survey-question
        v-if="currentQuestion?.display === 'scale'"
        :question="currentQuestion"
        :userResponse="userResponse[currentQuestion.questionId]"
        :updateUserResponse="updateUserResponse"
      />
      <div v-else-if="survey.length && currentQuestion">
        <div class="question__title">
          {{ currentQuestion.questionText }}
        </div>

        <div
          class="question__responses"
          :class="{
            'question__responses-images': isRowOfImages,
          }"
        >
          <template v-for="response in currentQuestion.responses">
            <survey-image
              v-if="isRowOfImages"
              :data-testid="`survey-question-${response.responseText}`"
              class="question__response question__response-image"
              :key="`${response.responseId}-image`"
              :src="response.responseDisplayImage ?? ''"
              :label="response.responseText"
              :questionId="currentQuestion.questionId"
              :responseId="response.responseId"
              :isSelected="
                userResponse[currentQuestion.questionId].responseId ===
                response.responseId
              "
              @survey-image-click="updateUserResponse"
            />

            <survey-radio
              v-else-if="
                currentQuestion.questionType === QUESTION_TYPES.multipleChoice
              "
              class="question__response"
              :data-testid="`survey-question-${response.responseText}`"
              :key="`${response.responseId}-radio`"
              :id="`${currentQuestion.questionId}_${response.responseId}`"
              :radioValue="response.responseId"
              :name="currentQuestion.questionId"
              :checked="
                userResponse[currentQuestion.questionId].responseId ===
                response.responseId
              "
              :questionId="currentQuestion.questionId"
              :responseId="response.responseId"
              :label="response.responseText"
              :isOpenResponseDisabled="
                userResponse[currentQuestion.questionId].responseId !==
                response.responseId
              "
              :openResponseValue="
                userResponse[currentQuestion.questionId].openResponse
              "
              :placeholder="`Tell us your goal!`"
              @survey-radio-input="updateUserResponse"
            />
          </template>
        </div>
      </div>

      <div v-if="!mobileMode" class="presession-survey__separator" />
      <div class="presession-survey__buttons">
        <large-button
          :showArrow="false"
          @click="prevStep"
          v-if="currentStep > 1 || hasSubjectSelection"
          >Back</large-button
        >

        <large-button
          primary
          @click="nextStep"
          data-testid="presession-next-button"
          v-if="currentStep !== survey.length"
          :disabled="isNextButtonDisabled ? true : null"
          >Next</large-button
        >

        <large-button
          primary
          data-testid="presession-submit"
          v-if="currentStep === survey.length"
          @click="submitSurvey"
          :disabled="!isSurveyComplete ? true : null"
          >Start a chat</large-button
        >
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useAppModalStore } from '@/stores/app/modal'
import { useAppStore } from '@/stores/app'
import { useSessionStore } from '@/stores/session'
import LargeButton from '@/components/LargeButton.vue'
import Stepper from '@/components/Stepper.vue'
import NetworkService from '@/services/NetworkService'
import type { PresessionSurveySubmission } from '@/services/NetworkService'
import type { SurveyQueryResponsePublic } from '@upchieve/api-contracts/surveys'
import type {
  SurveyDefinition,
  SurveyQuestionDefinition,
  SurveyUserResponsesMap,
} from '@/services/SurveyService'
import CrossIcon from '@/assets/cross.svg'
import { QUESTION_TYPES } from '@/consts'
import SurveyRadio from '@/components/Surveys/SurveyRadio.vue'
import SurveyImage from '@/components/Surveys/SurveyImage.vue'
import SurveyQuestion from '@/components/Surveys/SurveyQuestion.vue'

const props = withDefaults(
  defineProps<{
    subject: string
    hasSubjectSelection?: boolean
    surveyDefinition?: SurveyQueryResponsePublic | null
  }>(),
  {
    hasSubjectSelection: false,
    surveyDefinition: null,
  }
)

const emit = defineEmits<{
  'survey-completed': []
  'back-to-subject': []
}>()

const appModalStore = useAppModalStore()
const sessionStore = useSessionStore()
const { mobileMode } = storeToRefs(useAppStore())

const currentStep = ref(1)
const userResponse = ref<SurveyUserResponsesMap>({})
const definition = ref<SurveyDefinition | null>(null)

const survey = computed(() => definition.value?.survey ?? [])

onMounted(async () => {
  const surveyDefinition =
    props.surveyDefinition ??
    (await NetworkService.getPresessionSurvey(props.subject)).data
  // The contract types responseId and responseText as optional and has no `display`; the API sends all three where used.
  definition.value = surveyDefinition as SurveyDefinition
  buildUserResponse()
  /**
   * The Presession survey component is rendered within the SubjectSelectionModal,
   * which is uses the ModalTemplate. Hide the default template buttons when we
   * transition into this modal.
   */
  appModalStore.update({
    modalTemplateProps: { showTemplateButtons: false },
  })
})

const isSurveyComplete = computed(() => {
  for (const question of survey.value) {
    const questionId = question.questionId
    const response = userResponse.value[questionId]

    if (!response?.responseId) return false

    // check if a response that should have an open response was entered
    const otherResponse = question.responses.find(
      (r) => r.responseText === 'Other'
    )
    if (
      otherResponse &&
      otherResponse.responseId === response.responseId &&
      !response.openResponse
    )
      return false
  }
  return true
})

// In order to access the 0-based array of `survey` we must take one from the currentStep
const currentQuestion = computed(
  (): SurveyQuestionDefinition | undefined =>
    survey.value[currentStep.value - 1]
)

// checks if the current question has a row of responses that require to show a display image
const isRowOfImages = computed(
  () =>
    currentQuestion.value?.responses.every((a) => a.responseDisplayImage) ??
    false
)

const isNextButtonDisabled = computed(() => {
  const response =
    currentQuestion.value &&
    userResponse.value[currentQuestion.value.questionId]
  return (
    response &&
    (!response.responseId ||
      (response.responseId === 68 && !response.openResponse))
  )
})

function submitSurvey() {
  if (!isSurveyComplete.value || !definition.value) return

  const submissions: PresessionSurveySubmission['submissions'] = []
  for (const question of survey.value) {
    const response = userResponse.value[question.questionId]
    submissions.push({
      questionId: Number(question.questionId),
      responseChoiceId: Number(response.responseId),
      openResponse: response.openResponse,
    })
  }

  sessionStore.updatePresessionSurvey({
    surveyId: definition.value.surveyId,
    surveyTypeId: definition.value.surveyTypeId,
    submissions,
  })
  emit('survey-completed')
}

function cancel() {
  appModalStore.hide()
}

function nextStep() {
  currentStep.value++
}

function prevStep() {
  if (currentStep.value === 1 && props.hasSubjectSelection) {
    emit('back-to-subject')
  } else {
    currentStep.value--
  }
}

// builds a default user response to be stored in state that maps a survey question ID to a response map
function buildUserResponse() {
  const responses = { ...userResponse.value }

  for (const question of survey.value) {
    responses[question.questionId] = {
      responseId: undefined,
      openResponse: '',
    }
  }

  userResponse.value = responses
}

function updateUserResponse(
  questionId: number,
  responseId: number | undefined,
  openResponseText = ''
) {
  userResponse.value = {
    ...userResponse.value,
    [questionId]: {
      ...userResponse.value[questionId],
      responseId,
      openResponse: openResponseText,
    },
  }
}
</script>

<style lang="scss" scoped>
.survey-container {
  @include flex-container(column);
}

.presession-survey {
  width: 100%;
  display: flex;
  flex-direction: column;
  text-align: left;

  &__title {
    font-weight: 500;
    @include font-category('display-small');
    margin: 0.5em 0;
    color: $c-soft-black;
  }

  &__subtitle {
    @include font-category('helper-text');
  }

  &__separator {
    border: 1px solid $c-border-grey;
    width: 100%;
    height: 1px;
  }

  &__buttons {
    width: 100%;
    @include flex-container(row, flex-end, center);
    margin: 1.5em 0;

    button {
      margin-right: 1em;

      &:last-child {
        margin-right: initial;
      }
    }
  }
}

.question {
  &__title {
    margin-bottom: 5px;
    text-align: left;
    font-weight: 500;
    color: $c-soft-black;
    @include font-category('heading');
  }

  &__responses {
    text-align: left;
    margin: 1.5em 0;

    &-images {
      @include flex-container(row, center);
      flex-wrap: wrap;
      margin-top: 2em;
    }
  }

  &__response {
    margin: 0.75em 0;

    &-image {
      flex-basis: 30%;

      @include breakpoint-above('medium') {
        flex-basis: 20%;
      }
    }
  }
}

.stepper {
  width: 200px;
  margin: 1em 0 1.5em 0;
}

.stepper :deep(path) {
  fill: white;
}

.cross-icon-click-container {
  cursor: pointer;
  align-self: flex-end;
}
.cross-icon {
  fill: $icon-grey;
  width: 15px;
  height: 15px;
}
</style>
