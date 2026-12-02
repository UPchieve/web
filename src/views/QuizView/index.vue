<template>
  <div
    class="quiz-container"
    :class="showQuizReview && 'quiz-container--review-answers'"
  >
    <div v-if="isAutoFlowUser" class="subjects-link" @click="goToSubjectsPage">
      <arrow-icon class="subjects-link--arrow-icon" />
      <span class="subjects-link--text">Back to subjects page</span>
    </div>
    <div class="training-quiz" :class="trainingQuizClasses">
      <div :class="showQuizReview ? 'done-header' : 'header'">
        <h1 class="title">{{ quizName }} Certification Quiz</h1>
        <div
          v-if="showQuizReview"
          class="review-buttons"
          :class="{
            'review-buttons--align-end': quizOutcome?.passed,
          }"
        >
          <template v-if="!quizOutcome?.passed">
            <large-button
              primary
              :showArrow="false"
              data-testid="btn-review-concepts"
              @click="goToStudyMaterials"
              class="review-buttons--button"
              ><span>Review concepts</span>
            </large-button>
            <large-button
              class="review-buttons--button review-buttons--button-end"
              :showArrow="false"
              data-testid="retake-quiz"
              @click="reloadQuiz"
              ><span>Retake quiz</span>
            </large-button>
          </template>
          <template v-else>
            <large-button
              primary
              :showArrow="false"
              routeTo="/training"
              class="review-buttons--button"
              ><span>Take another quiz</span>
            </large-button>
            <large-button
              class="review-buttons--button review-buttons--button-end"
              :showArrow="false"
              routeTo="/dashboard"
              ><span>Go to Dashboard</span>
            </large-button>
          </template>
        </div>
      </div>
      <div class="quiz-inner">
        <div v-if="quizLoading" class="loading-body">
          <loading-message message="Loading quiz" />
        </div>
        <div v-else-if="loadingQuizResults" class="loading-body">
          <loading-message message="Getting your quiz results" />
        </div>
        <div v-else-if="errorMessage" class="">
          <div class="resubmit-quiz">
            <p>{{ errorMessage }}</p>
          </div>
          <div class="quiz-buttons">
            <large-button
              class="quiz-buttons--button--resubmit"
              @click="submitQuiz"
              ><span>Resubmit Quiz</span></large-button
            >
          </div>
        </div>
        <div v-else>
          <div v-if="showNoQuiz" class="instructions">
            A {{ quizName }} quiz has not yet been created. If you would like to
            begin tutoring students on this topic, please contact UPchieve.
          </div>
          <router-link
            v-if="showNoQuiz"
            class="contact btn"
            type="button"
            to="/contact"
          >
            CONTACT US
          </router-link>
          <div v-if="showQuizStart">
            <div>
              <div class="instructions">
                <h2 class="instructions-header">Get ready, set...</h2>
                <div class="instructions-content">
                  <p>
                    You're about to start a quiz with
                    {{ quizLength }} questions. There's no time limit, but we
                    recommend setting aside at least 15 minutes. Once you feel
                    ready, press
                    <span class="instructions-start-quiz">"Start Quiz"</span>
                    below!
                  </p>
                  <p v-if="isQuizStudyMaterialUser">
                    You can also press the "Study" button to study the material
                    we've created before taking the quiz
                  </p>
                </div>
              </div>
              <div class="quiz-buttons">
                <large-button
                  v-if="isQuizStudyMaterialUser"
                  :showArrow="false"
                  @click="goToStudyMaterials()"
                  class="quiz-buttons--button"
                  ><span>Study</span>
                </large-button>
                <large-button
                  data-testid="btn-start-quiz"
                  primary
                  :showArrow="false"
                  @click="startQuiz()"
                  class="quiz-buttons--button quiz-buttons--primary-button"
                  ><span>Start Quiz</span>
                </large-button>
              </div>
            </div>
          </div>

          <quiz-questions
            v-if="showQuizQuestions"
            :quizLength="quizLength"
            @submitQuiz="submitQuiz"
          />
          <quiz-review v-if="showQuizReview" />
          <quiz-results
            v-if="showQuizResults && quizOutcome"
            :quizResults="quizOutcome"
            :quizLength="quizLength"
            :reloadQuiz="reloadQuiz"
            :isFirstQuiz="isFirstQuiz"
            @showReview="showReview"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeMount, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import Case from 'case'
import { useUserStore } from '@/stores/user'
import { useSubjectsStore } from '@/stores/subjects'

import LoadingMessage from '@/components/LoadingMessage.vue'
import TrainingService from '@/services/TrainingService'

import QuizQuestions from './QuizQuestions.vue'
import QuizResults from './QuizResults.vue'
import QuizReview from './QuizReview.vue'

import { EVENTS } from '@/consts'
import AnalyticsService from '@/services/AnalyticsService'
import LargeButton from '@/components/LargeButton.vue'
import ArrowIcon from '@/assets/arrow.svg'
import LoggerService from '@/services/LoggerService'

type QuizResult = Awaited<ReturnType<typeof TrainingService.submitQuiz>>

// TODO: Refactor this file - CSS, make use of async, and better error handling
const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const { subjects } = storeToRefs(useSubjectsStore())
const {
  user,
  isQuizStudyMaterialUser,
  hasASubjectCertification,
  isAutoFlowUser,
  isStudentVolunteer,
} = storeToRefs(userStore)

const category = Case.camel(String(route.params.category))

const quizLoading = ref(true)
const quizLength = ref(0)
const showQuizQuestions = ref(false)
const showQuizResults = ref(false)
const showQuizReview = ref(false)
const showQuizStart = ref(false)
const quizOutcome = ref<QuizResult | null>(null)
const loadingQuizResults = ref(false)
const isFirstQuiz = ref(false)
const errorMessage = ref('')

const showNoQuiz = computed(() => !quizLength.value)

const quizName = computed(() => {
  if (category === 'esl') return category.toUpperCase()
  const subject = subjects.value[category]
  if (subject) return subject.displayName
  return category.charAt(0).toUpperCase() + category.slice(1)
})

const trainingQuizClasses = computed(() => ({
  'training-quiz--passed': !!quizOutcome.value?.passed,
  'training-quiz--failed': !!quizOutcome.value && !quizOutcome.value.passed,
  'training-quiz--review-answers': showQuizReview.value,
}))

onBeforeMount(() => {
  void loadQuiz()
  isFirstQuiz.value = !hasASubjectCertification.value
})

function startQuiz() {
  showQuizQuestions.value = true
  showQuizStart.value = false
  AnalyticsService.captureEvent(EVENTS.QUIZ_STARTED, {
    event: EVENTS.QUIZ_STARTED,
    subject: category,
  })
}

async function submitQuiz() {
  showQuizQuestions.value = false
  loadingQuizResults.value = true
  errorMessage.value = ''
  try {
    const data = await TrainingService.submitQuiz()
    quizOutcome.value = data
    loadingQuizResults.value = false
    showQuizResults.value = true
    const quizEvent = data.passed ? EVENTS.QUIZ_PASSED : EVENTS.QUIZ_FAILED
    AnalyticsService.captureEvent(quizEvent, {
      action: quizEvent,
      subject: category,
    })
    if (isStudentVolunteer.value) {
      AnalyticsService.captureEvent(
        data.passed
          ? EVENTS.ROLE_SWITCHING_USER_PASSED_CERTIFICATION_QUIZ
          : EVENTS.ROLE_SWITCHING_USER_FAILED_CERTIFICATION_QUIZ,
        {
          quiz: category,
        }
      )
      AnalyticsService.captureEvent(
        EVENTS.ROLE_SWITCHING_USER_COMPLETED_CERTIFICATION_QUIZ,
        {
          quiz: category,
        }
      )
    }

    if (data.passed) {
      const updatedCerts = Object.assign(user.value.certifications, {
        [category]: { passed: true, tries: data.tries },
      })
      userStore.addToUser({
        certifications: updatedCerts,
        totalQuizzesPassed: user.value.totalQuizzesPassed + 1,
      })
    }
  } catch (err) {
    loadingQuizResults.value = false
    errorMessage.value =
      'Something went wrong, please resubmit. If the issue persists, please reach out to UPchieve.'
    LoggerService.noticeError(err)
  }
}

function showReview() {
  showQuizResults.value = false
  showQuizReview.value = true
}

function reloadQuiz() {
  void loadQuiz()
}

async function loadQuiz() {
  quizLoading.value = true
  try {
    const length = await TrainingService.loadQuiz(category)
    quizLength.value = length
    showQuizStart.value = !!length
  } catch (err) {
    quizLength.value = 0
    showQuizStart.value = false
    LoggerService.noticeError(err)
  } finally {
    quizLoading.value = false
    showQuizResults.value = false
    showQuizReview.value = false
    quizOutcome.value = null
  }
}

function goToStudyMaterials() {
  void router.push(`/training/review/${Case.kebab(category)}`)
}

function goToSubjectsPage() {
  if (isAutoFlowUser.value) void router.push('/welcome')
  else void router.push('/training')
}
</script>

<style lang="scss" scoped>
.training-quiz {
  display: flex;
  position: relative;
  flex-direction: column;
  font-size: 16px;
  background: #fff;
  border-radius: 8px;
  margin: 10px;
  padding: $spacing-sm $spacing-sm 8em;
  border-left: 5px solid $c-information-blue;

  @include breakpoint-above('medium') {
    margin: 0 0 2.5em 2.5em;
    padding: 2.5em;
  }

  &--passed {
    border-left: 5px solid $c-success-green;
  }

  &--failed {
    border-left: 5px solid $c-error-red;
  }
}

.quiz-container {
  max-width: 1000px;
  margin-top: 1em;

  @include breakpoint-above('medium') {
    margin-top: 2.5em;
    width: 80%;
  }

  @include breakpoint-above('huge') {
    width: 55%;
  }

  &--review-answers {
    @include breakpoint-above('huge') {
      width: 80%;
    }
  }
}

.subjects-link {
  @include flex-container(row, initial, center);
  display: inline-flex;
  padding-left: 0.9em;
  max-width: 1000px;
  margin-bottom: 1em;
  color: $c-information-blue;
  cursor: pointer;

  @include breakpoint-above('medium') {
    margin-left: 2.5em;
  }

  &--text {
    margin-bottom: 0;
  }

  &--arrow-icon {
    width: 20px;
    fill: $c-information-blue;
    transform: rotate(180deg);
    margin-right: 0.4em;
  }
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.done-header {
  @include breakpoint-above('large') {
    @include flex-container(row, space-between, center);
  }
}

.title {
  font-size: 24px;
  margin: 0;
  font-weight: 500;
  color: #343440;
}

.loading-body {
  margin: 5em auto 0;
}

.quiz-inner {
  display: flex;
  flex-direction: column;
  min-height: 200px;
}

.btn {
  background: #f6f6f6;
  border-radius: 20px;
  width: 140px;
  box-sizing: content-box;
  height: 26px;
  line-height: 26px;
  color: #16d2aa;
  font-weight: 600;
}

.btn:hover {
  background-color: #16d2aa;
  color: #fff;
}

.instructions {
  &-content {
    margin: 1em 0;
    margin-bottom: 4em;
  }

  &-header {
    font-size: 18px;
    margin-top: 0.5em;
    margin-bottom: 1em;
  }

  &-start-quiz {
    font-weight: 500;
  }
}

@media screen and (max-width: 700px) {
  .done.btn {
    width: 6em;
  }
}

@media screen and (max-width: 426px) {
  .done-header {
    flex-direction: column;
  }

  .done.btn {
    margin-top: 2em;
    width: 80%;
  }
}

.review-buttons {
  @include flex-container(row, space-between);
  width: 100%;
  margin-top: 1em;

  @include breakpoint-above('large') {
    width: 40%;
    margin-top: 0;
  }

  &--button {
    width: 45%;

    @include breakpoint-above('large') {
      margin-top: 0;
    }
  }
}

.quiz-buttons {
  @include flex-container(row, space-between);

  @include breakpoint-above('large') {
    @include flex-container(row, flex-end);
  }

  &--button {
    width: 120px;

    @include breakpoint-above('tiny') {
      width: 150px;
    }

    @include breakpoint-above('large') {
      margin-left: 2em;
    }

    &--resubmit {
      background-color: #16d2aa;
      color: white;
    }
  }
}

@media screen and (min-width: 990px) and (max-width: 1100px) {
  .training-quiz--review-answers {
    width: 90%;
  }
}

.resubmit-quiz {
  @include flex-container(column, center, center);
  margin: 5em 0;
}
</style>
