<template>
  <div class="container">
    <div class="progress-bar-container">
      <progress-bar
        :barWidth="barWidth"
        :quizLength="quizLength"
        :questionNumber="questionNumber"
      />
    </div>

    <div ref="quizBody" class="quiz-body">
      <div v-if="questionNumber" class="question-number">
        Question {{ questionNumber }}
      </div>

      <div
        :key="`question-text-${questionNumber}`"
        class="questionText"
        data-testid="question-text"
      >
        {{ questionText }}
      </div>

      <div
        v-if="imageSrc"
        class="question-image-container"
        data-testid="question-image-container"
      >
        <div
          :style="imageStyle"
          class="question-image"
          data-testid="question-image"
        />
        <image-expand-icon
          class="image-sizer-icon"
          @click="handleImageExpansion"
          data-testid="expand-image"
        />
      </div>

      <div
        v-if="isImageExpanded && imageSrc"
        class="upc-modal question-image-modal"
        @click="handleImageExpansion"
      >
        <div
          class="question-image-expanded-container"
          data-testid="question-image-expanded-container"
        >
          <image-collapse-icon
            class="image-sizer-icon"
            @click="handleImageExpansion"
            data-testid="collapse-image"
          />
          <img :src="imageSrc" class="question-image--expanded" />
        </div>
      </div>

      <form
        autocomplete="off"
        class="possible-answers"
        data-testid="quiz-questions"
      >
        <div
          v-for="(item, index) in answersWithLabels"
          :key="`item-${questionNumber}-${item.val}-${index}`"
        >
          <div class="options answer-option" @click="selectAnswer(item.val)">
            <input
              :value="item.val"
              v-model="picked"
              type="radio"
              :id="item.val"
              :data-testid="item.val"
              :aria-label="item.label"
              class="answer-option--input"
            />
            <label
              :for="item.val"
              :id="'answer-' + item.val"
              :data-testid="`$answer-${item.val}`"
              class="answer-option--label"
            >
              {{ item.label }}
            </label>
          </div>
        </div>
        <p class="quiz-error">{{ errorMsg }}</p>
      </form>
    </div>

    <div class="btn-container">
      <large-button
        v-if="showPrevious"
        data-testid="btn-question-previous"
        variant="secondary"
        :showArrow="false"
        @click="previous"
      >
        PREVIOUS
      </large-button>

      <large-button
        v-if="showNext"
        data-testid="btn-question-next"
        variant="secondary"
        :showArrow="false"
        @click="next"
      >
        NEXT
      </large-button>

      <large-button
        v-if="showSubmit"
        data-testid="btn-submit-quiz"
        variant="primary"
        :showArrow="false"
        @click="submit"
      >
        SUBMIT QUIZ
      </large-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  nextTick,
  onMounted,
  ref,
  useTemplateRef,
  type CSSProperties,
} from 'vue'
import TrainingService, { type QuizQuestion } from '@/services/TrainingService'
import ProgressBar from './ProgressBar.vue'
import ImageExpandIcon from '@/assets/image-expand.svg'
import ImageCollapseIcon from '@/assets/image-collapse.svg'
import LoggerService from '@/services/LoggerService'
import LargeButton from '@/components/LargeButton.vue'

const props = defineProps<{
  quizLength: number
}>()

const emit = defineEmits<{
  submitQuiz: []
}>()

const quizBody = useTemplateRef<HTMLElement>('quizBody')

const picked = ref('')
const showPrevious = ref(false)
const showNext = ref(false)
const showSubmit = ref(false)
const questionNumber = ref(0)
const barWidth = ref(0)
const questionText = ref('')
const items = ref<QuizQuestion['possibleAnswers']>([])
const imageStyle = ref<CSSProperties>({})
const errorMsg = ref('')
const imageSrc = ref<string | undefined>('')
const isImageExpanded = ref(false)

const answersWithLabels = computed(() =>
  items.value.map((item) => ({
    ...item,
    label: `${item.val}. ${item.txt}`,
  }))
)

onMounted(() => {
  getFirstQuestion()
  void nextTick(rerenderMathJaxElements)
})

function clearMathJaxElements() {
  if (!quizBody.value) {
    LoggerService.noticeError(
      'Missing quiz body - cannot clear MathJax elements'
    )
    return
  }

  if (!window.MathJax?.typesetClear) {
    LoggerService.noticeError('MathJax typesetClear is not available')
    return
  }

  window.MathJax.typesetClear([quizBody.value])
}

async function rerenderMathJaxElements() {
  if (!quizBody.value) {
    LoggerService.noticeError(
      'Missing quiz body - cannot rerender MathJax elements'
    )
    return
  }

  if (!window.MathJax?.typesetPromise) {
    LoggerService.noticeError('MathJax typesetPromise is not available')
    return
  }

  try {
    await window.MathJax.typesetPromise([quizBody.value])
  } catch (error) {
    LoggerService.noticeError(error)
  }
}

function updateProgressBar() {
  const index = TrainingService.getIndex()
  questionNumber.value = index + 1
  barWidth.value = (100 / (props.quizLength - 1)) * index

  for (let i = 1; i < props.quizLength + 1; i++) {
    const element = document.getElementById(`circle-${i}`)
    if (!element) continue

    element.style.background = i < index + 2 ? '#16D2AA' : '#EEEEEE'
  }
}

function styleImage(src?: string) {
  if (src) {
    imageStyle.value = {
      backgroundImage: `url(${src})`,
      width: '100%',
      height: '100%',
      display: 'flex',
      backgroundSize: 'contain',
      backgroundRepeat: 'no-repeat',
      backgroundPosition: 'center',
    }
  } else {
    imageStyle.value = {}
  }
}

function getFirstQuestion() {
  const question = TrainingService.getFirstQuestion()
  questionText.value = question.questionText
  styleImage(question.imageSrc)
  imageSrc.value = question.imageSrc
  items.value = question.possibleAnswers
  showNext.value = true

  if (!TrainingService.hasNext()) {
    showNext.value = false
    showSubmit.value = true
  }

  questionNumber.value = TrainingService.getIndex() + 1
}

function previous() {
  clearMathJaxElements()

  TrainingService.saveAnswer(picked.value)
  picked.value = ''

  const data = TrainingService.getPreviousQuestion()
  if (!data) throw new TypeError('No question available')
  const { question } = data

  picked.value = data.picked
  questionText.value = question.questionText
  imageSrc.value = question.imageSrc
  styleImage(question.imageSrc)
  items.value = question.possibleAnswers

  updateProgressBar()

  if (!TrainingService.hasPrevious()) {
    showPrevious.value = false
  }

  if (errorMsg.value) {
    errorMsg.value = ''
  }

  showSubmit.value = false
  showNext.value = true

  void nextTick(rerenderMathJaxElements)
}

function next() {
  clearMathJaxElements()

  TrainingService.saveAnswer(picked.value)
  picked.value = ''

  const data = TrainingService.getNextQuestion()
  if (!data) throw new TypeError('No question available')
  const { question } = data

  picked.value = data.picked
  questionText.value = question.questionText
  imageSrc.value = question.imageSrc
  styleImage(imageSrc.value)
  items.value = question.possibleAnswers

  updateProgressBar()

  if (!TrainingService.hasNext()) {
    showNext.value = false
    showSubmit.value = true
  }

  showPrevious.value = true

  void nextTick(rerenderMathJaxElements)
}

function submit() {
  TrainingService.saveAnswer(picked.value)

  if (!TrainingService.hasCompleted()) {
    errorMsg.value = 'You must answer all questions before submitting the quiz!'
  } else {
    emit('submitQuiz')
  }
}

function handleImageExpansion(event: MouseEvent) {
  event.stopImmediatePropagation()
  const { target } = event

  if (
    isImageExpanded.value &&
    target instanceof Element &&
    target.classList.contains('question-image--expanded')
  ) {
    return
  }

  isImageExpanded.value = !isImageExpanded.value
}

function selectAnswer(value: string) {
  picked.value = value
}
</script>
<style lang="scss" scoped>
.container {
  width: 100%;
  margin: 0 auto;
}

.progress-bar-container {
  margin: 2em auto;
  width: 100%;
  max-width: 600px;
}

.quiz-body {
  width: 100%;
  max-width: 600px;
  text-align: left;
  margin: 0 auto;
  margin-bottom: 2em;
  @include child-spacing(top, $spacing-lg);
}

input[type='radio']:checked {
  background-color: #16d2aa;
}

.possible-answers {
  @include child-spacing(top, $spacing-xs);
}

label {
  font-weight: $font-weight-regular;
  display: inline;
}

.answer-option {
  @include flex-container(row, initial, center);
  cursor: pointer;

  &:hover &--label {
    background-color: $selected-green;
  }

  &--input,
  &--label {
    cursor: inherit;
  }

  &--label {
    margin-left: $spacing-xs;
    margin-bottom: 0;
    flex: 1;
    padding: $spacing-xs;
    border-radius: $radius-sm;
    transition: background-color $transition-standard;
  }

  &--input:checked + &--label {
    background-color: $upchieve-chat-bot-green;
    font-weight: $font-weight-medium;
  }
}

.question-number {
  font-weight: $font-weight-bold;
  width: 100%;
  align-self: center;
  text-align: left;
}

.quiz-error {
  color: $c-error-red;
}

.btn-container {
  @include flex-container(row, space-between);
  left: 0;
  width: 100%;

  max-width: 600px;
  left: 0;
  right: 0;
  margin: 2em auto 0;
}

.questionText {
  white-space: pre-wrap;
}

.question-image {
  &-container {
    position: relative;
    width: 300px;
    height: 300px;
  }

  &-modal {
    background: rgba(0, 0, 0, 0.4);
    @include breakpoint-below('medium') {
      @include flex-container(row, initial, center);
    }
  }

  &--expanded {
    height: 100%;
    width: 100%;
  }

  &-expanded-container {
    position: relative;
    height: 100%;
    margin: 0 auto;

    @include breakpoint-below('medium') {
      width: 80%;
      height: 80%;
    }

    @include breakpoint-below('tiny') {
      width: 90%;
      height: 90%;
    }
  }
}

.image-sizer-icon {
  position: absolute;
  width: 20px;
  height: 20px;
  margin: $spacing-sm;
  top: 0;
  right: 0;
  &:hover {
    transform: scale(1.1);
    transition: transform $transition-slow;
  }
}

@include breakpoint-below('medium') {
  .btn-container {
    width: 100%;
  }
}

@include breakpoint-below('small') {
  // override inline styling
  .question-image {
    width: 100% !important;
  }
}
</style>
