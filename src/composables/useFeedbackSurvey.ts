import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { orderBy, remove } from 'lodash-es'
import NetworkService from '@/services/NetworkService'
import { useUserStore } from '@/stores/user'
import type {
  SurveyQuestionDefinition,
  SurveyQuestionSubmission,
  SurveyResponseDefinition,
} from '@/services/SurveyService'
import type { Uuid } from '@/types/shared'
import {
  getQuestionDisplayType,
  getQuestionSectionHeader,
  isGuidelineIssueListQuestion,
  isHighRatingQuestion,
  isHighRatingResponse,
  isIssuePresentQuestion,
  isLowRatingQuestion,
  isLowRatingResponse,
  isStarRankingQuestion,
} from '@/views/feedback-questions'

export type FeedbackQuestion = {
  questionId: number
  question: SurveyQuestionDefinition
  isVisible: boolean
  questionType: string
  headerText: string | undefined
}

type FeedbackAnswer = {
  responseId: number | number[] | null
  openResponse: string
}

export function useFeedbackSurvey() {
  const { isVolunteer, isStudent } = storeToRefs(useUserStore())
  const allQuestions = ref<FeedbackQuestion[]>([])
  const userResponse = ref<Record<number, FeedbackAnswer>>({})
  const isFavoriteCoachLimitReached = ref(false)

  const questions = computed(() => allQuestions.value.map((q) => q.question))
  const filteredQuestions = computed(() =>
    allQuestions.value.filter((q) => q.isVisible)
  )

  function buildQuestions(survey: SurveyQuestionDefinition[]) {
    const orderedQuestions = orderBy(survey, (q) => q.displayPriority)

    allQuestions.value = orderedQuestions.map((q, index) => {
      const isHiddenOnStart =
        isLowRatingQuestion(q) ||
        isHighRatingQuestion(q) ||
        isGuidelineIssueListQuestion(q)
      const currentSection = getQuestionSectionHeader(q, isVolunteer.value)
      const previousQuestion = orderedQuestions[index - 1]
      const previousSection = previousQuestion
        ? getQuestionSectionHeader(previousQuestion, isVolunteer.value)
        : undefined

      return {
        questionId: q.questionId,
        question: q,
        isVisible: !isHiddenOnStart,
        questionType: getQuestionDisplayType(q),
        headerText:
          currentSection !== previousSection ? currentSection : undefined,
      }
    })
  }

  async function loadFavoriteCoachStatus(volunteerId: Uuid) {
    const response = await NetworkService.checkIsFavoriteVolunteer(volunteerId)
    const isFavoriteCoach = response.data.isFavorite
    if (!isFavoriteCoach) {
      const remainingResponse =
        await NetworkService.getRemainingFavoriteVolunteers()
      isFavoriteCoachLimitReached.value = remainingResponse.data.remaining === 0
    }
  }

  function ratingQuestionShowHide(
    questionId: number,
    responseId: number | null
  ) {
    const ratingQuestion = questions.value.find((q) => isStarRankingQuestion(q))
    if (ratingQuestion && questionId === ratingQuestion.questionId) {
      const ratingResponse = ratingQuestion.responses.find(
        (r) => r.responseId === responseId
      )
      // the answer comes from a rendered response, so it is always found
      const responseText = ratingResponse!.responseText
      const showHighRatingQuestion =
        isHighRatingResponse(responseText) && !isFavoriteCoachLimitReached.value
      const showLowRatingQuestion = isLowRatingResponse(responseText)

      allQuestions.value.forEach((q) => {
        if (isHighRatingQuestion(q.question)) {
          q.isVisible = showHighRatingQuestion
        } else if (isLowRatingQuestion(q.question)) {
          q.isVisible = showLowRatingQuestion
        }
      })
    }
  }

  function guidelineQuestionShowHide(
    questionId: number,
    responseId: number | null
  ) {
    const guidelineQuestion = questions.value.find((q) =>
      isIssuePresentQuestion(q)
    )
    if (guidelineQuestion && questionId === guidelineQuestion.questionId) {
      const guidelineResponse = guidelineQuestion.responses.find(
        (r) => r.responseId === responseId
      )
      allQuestions.value = allQuestions.value.map((q) => {
        if (isGuidelineIssueListQuestion(q.question)) {
          // the answer comes from a rendered response, so it is always found
          q.isVisible = guidelineResponse!.responseText === 'Yes'
        }
        return q
      })
    }
  }

  function buildUserResponse(survey: SurveyQuestionDefinition[]) {
    const answers = Object.assign({}, userResponse.value)
    for (const question of survey) {
      answers[question.questionId] = { responseId: null, openResponse: '' }
    }
    userResponse.value = answers
  }

  function isMultiselectSelected(questionId: number, responseId: number) {
    const selected = userResponse.value[questionId].responseId
    return Array.isArray(selected) && selected.includes(responseId)
  }

  function updateUserResponseMultiselect(
    questionId: number,
    responseId: number
  ) {
    const existing = userResponse.value[questionId].responseId
    let currentSelected = Array.isArray(existing) ? existing : null
    if (!currentSelected) {
      currentSelected = [responseId]
    } else if (currentSelected.find((r) => r === responseId)) {
      remove(currentSelected, (r) => r === responseId)
    } else {
      currentSelected.push(responseId)
    }

    const responseAnswer = {
      [questionId]: Object.assign({}, userResponse.value[questionId], {
        responseId: currentSelected,
      }),
    }
    userResponse.value = Object.assign({}, userResponse.value, responseAnswer)
  }

  function updateUserResponse(
    questionId: number,
    responseId: number | null,
    openResponseText = ''
  ) {
    ratingQuestionShowHide(questionId, responseId)
    guidelineQuestionShowHide(questionId, responseId)

    // clear out responses for all hidden questions so we don't save junk data (change to actually-selected answer will handle re-render)
    allQuestions.value
      .filter((item) => !item.isVisible)
      .map((item) => item.question.questionId)
      .forEach((id) => {
        userResponse.value[id] = { responseId: null, openResponse: '' }
      })

    const responseAnswer = {
      [questionId]: Object.assign({}, userResponse.value[questionId], {
        responseId,
        openResponse: openResponseText,
      }),
    }
    userResponse.value = Object.assign({}, userResponse.value, responseAnswer)
  }

  function shouldStarShowSelected(
    question: SurveyQuestionDefinition,
    response: SurveyResponseDefinition
  ) {
    if (!userResponse.value[question.questionId]) {
      return false
    }
    const currentDisplayPriority = response.responseDisplayPriority

    const selectedResponseId =
      userResponse.value[question.questionId].responseId
    const responseForSelectedResponseId = question.responses.find(
      (r) => r.responseId === selectedResponseId
    )
    if (currentDisplayPriority && responseForSelectedResponseId) {
      const selectedPriority =
        responseForSelectedResponseId.responseDisplayPriority
      return (
        selectedPriority !== undefined &&
        selectedPriority >= currentDisplayPriority
      )
    }
    return false
  }

  function hasAnsweredAtLeastOneQuestion() {
    for (const questionInfo of filteredQuestions.value) {
      const response = userResponse.value[questionInfo.question.questionId]
      if (response.openResponse || response.responseId) {
        return true
      }
    }
    return false
  }

  function getAnswerToQuestion(question: SurveyQuestionDefinition) {
    const questionResponseId =
      userResponse.value[question.questionId].responseId
    if (!questionResponseId) {
      return null
    }
    const selectedResponse = question.responses.find(
      (r) => r.responseId === questionResponseId
    )
    // the answer comes from a rendered response, so it is always found
    return selectedResponse!.responseText
  }

  function isFavoritingCoach() {
    if (isStudent.value) {
      const coachFavoritingQuestion = filteredQuestions.value.find((q) =>
        isHighRatingQuestion(q.question)
      )
      if (!coachFavoritingQuestion) {
        return false
      }
      const coachFavoritingAnswer = getAnswerToQuestion(
        coachFavoritingQuestion.question
      )
      return coachFavoritingAnswer && coachFavoritingAnswer === 'Yes'
    }
    return false
  }

  function buildSubmissions() {
    const submissions: SurveyQuestionSubmission[] = []
    let hasGivenHighRating = false
    for (const questionInfo of filteredQuestions.value) {
      const question = questionInfo.question
      const response = userResponse.value[question.questionId]
      if (isHighRatingQuestion(question)) {
        hasGivenHighRating = true
        // the answer to the coach-favoriting question is not included in the feedback submission
        continue
      } else if (
        (isLowRatingQuestion(question) ||
          isGuidelineIssueListQuestion(question)) &&
        Array.isArray(response.responseId)
      ) {
        // the answers to the what-went-wrong questions are multiselect; convert to several single-response answers for saving
        response.responseId.forEach((resp) => {
          submissions.push({
            questionId: Number(question.questionId),
            responseChoiceId: resp,
            openResponse: response.openResponse,
          })
        })
      } else {
        const openResponse = response.openResponse?.trim() ?? ''
        if (response.responseId || openResponse) {
          submissions.push({
            questionId: Number(question.questionId),
            // single-answer questions never hold a list here
            responseChoiceId: response.responseId as number | null,
            openResponse,
          })
        }
      }
    }
    return { submissions, hasGivenHighRating }
  }

  return {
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
  }
}
