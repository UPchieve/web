<template>
  <div class="score-container">
    <div>
      <p
        id="title-quiz-result"
        class="score-container--header"
        data-testid="quiz-results-header"
      >
        {{ headerMsg }}
      </p>
      <p
        :class="{
          'score--passed': quizResults.passed,
          'score--failed': !quizResults.passed,
        }"
        class="score"
      >
        {{ scoreMsg }}
      </p>
      <p class="instructions">
        {{ instructionMsg }}
      </p>
    </div>
    <div class="btn-container">
      <large-button
        v-if="leftBtn.route"
        :showArrow="false"
        :routeTo="leftBtn.route"
        class="btn"
        :data-testid="leftBtn.dataTestId"
      >
        {{ leftBtn.text }}
      </large-button>
      <large-button
        v-else-if="leftBtn.handleClick"
        :showArrow="false"
        @click="leftBtn.handleClick"
        class="btn"
        :data-testid="leftBtn.dataTestId"
      >
        {{ leftBtn.text }}
      </large-button>
      <large-button
        v-if="!isFirstQuiz && !quizResults.passed"
        :showArrow="false"
        @click="middleBtn.handleClick"
        class="btn"
      >
        {{ middleBtn.text }}
      </large-button>
      <large-button
        v-if="rightBtn.route"
        primary
        :showArrow="false"
        :routeTo="rightBtn.route"
        class="btn"
        :data-testid="rightBtn.dataTestId"
      >
        {{ rightBtn.text }}
      </large-button>
      <large-button
        v-else-if="rightBtn.handleClick"
        primary
        :showArrow="false"
        @click="rightBtn.handleClick"
        class="btn"
        :data-testid="rightBtn.dataTestId"
      >
        {{ rightBtn.text }}
      </large-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import Case from 'case'
import LargeButton from '@/components/LargeButton.vue'
import type { QuizScoreResponse } from '@upchieve/api-contracts/training'

type ResultButton = {
  text: string
  route?: string
  handleClick?: () => void
  dataTestId?: string
}

const props = defineProps<{
  quizResults: Pick<QuizScoreResponse, 'passed' | 'score' | 'isTrainingSubject'>
  quizLength: number
  reloadQuiz: () => void
  isFirstQuiz: boolean
}>()

const emit = defineEmits<{
  showReview: []
}>()

const route = useRoute()

const scoreMsg = ref('')
const headerMsg = ref('')
const instructionMsg = ref('')
const leftBtn = ref<ResultButton>({ text: '', route: '', dataTestId: '' })
const middleBtn = ref<ResultButton>({ text: '', route: '', dataTestId: '' })
const rightBtn = ref<ResultButton>({ text: '', route: '', dataTestId: '' })

function showReview() {
  emit('showReview')
}

onMounted(() => {
  const category = Case.camel(String(route.params.category))
  const isTrainingSubject = props.quizResults.isTrainingSubject

  if (props.quizResults.passed) {
    headerMsg.value = 'What a rockstar! You passed!'

    instructionMsg.value = props.isFirstQuiz
      ? `Once you finish setting up your account on your dashboard, you'll be notified of student requests for help in this subject. If you want to help students with even more subjects, just pass more quizzes located in the "Training" tab.`
      : isTrainingSubject
        ? "Now that you have this certification, you're one step closer to being able to help students!"
        : "Now that you have this certification, you'll be notified of student requests for help in this subject. If you want to help students with even more subjects, just pass more quizzes!"
    leftBtn.value = {
      text: 'Review answers',
      handleClick: showReview,
      dataTestId: 'btn-review-answers',
    }
    rightBtn.value = {
      text: 'Take another quiz',
      route: '/training',
    }
    if (props.isFirstQuiz)
      rightBtn.value = {
        text: 'Go to Dashboard',
        route: '/dashboard',
      }
  } else {
    headerMsg.value = "You failed this time, but don't give up!"
    instructionMsg.value = isTrainingSubject
      ? 'Please try taking this quiz again after reviewing your incorrect answers and checking out the training course materials again.'
      : 'Please try taking this quiz again after reviewing your incorrect answers and checking out the subject-specific review materials we provide on the Training page.'
    leftBtn.value = {
      dataTestId: 'btn-review-concepts',
      text: 'Review concepts',
      route: isTrainingSubject
        ? `/training/course/${Case.kebab(category)}`
        : `/training/review/${Case.kebab(category)}`,
    }
    middleBtn.value = {
      text: 'Review answers',
      handleClick: showReview,
      dataTestId: 'btn-review-answers',
    }
    if (props.isFirstQuiz)
      rightBtn.value = {
        text: 'Review answers',
        handleClick: showReview,
        dataTestId: 'btn-review-answers',
      }
    else
      rightBtn.value = {
        text: 'Retake quiz',
        handleClick: props.reloadQuiz,
        dataTestId: 'quiz-results-retake',
      }
  }

  scoreMsg.value = `Score: ${props.quizResults.score} out of ${props.quizLength} correct.`
})
</script>

<style lang="scss" scoped>
.btn {
  margin-top: 1em;
  width: 100px;

  @include breakpoint-above('tiny') {
    width: 150px;
  }

  @include breakpoint-above('small') {
    width: initial;
  }

  @include breakpoint-above('medium') {
    margin-bottom: 0;
    margin-left: 1em;
  }

  @include breakpoint-above('large') {
    margin-bottom: 0;
    margin-left: 2em;
  }
}

.btn-container {
  @include flex-container(row, space-around, center);
  width: 100%;
  margin-top: 4em;

  @include breakpoint-above('medium') {
    @include flex-container(row, flex-end, center);
  }
}

.score {
  margin-top: 1.25em;
  font-weight: 600;

  &--passed {
    color: $c-success-green;
  }

  &--failed {
    color: $c-error-red;
  }
}

.score-container {
  margin-top: 1em;

  &--header {
    font-weight: 500;
  }
}

@media screen and (max-width: 890px) {
  .score-container {
    width: 100%;
    left: 0;
  }
}
</style>
