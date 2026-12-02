import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import QuizReview from '@/views/QuizView/QuizReview.vue'
import TrainingService from '@/services/TrainingService'
import LoggerService from '@/services/LoggerService'

const SELECTORS = {
  question: '.review .question',
  image: '.question-image',
}

function makeQuestion(id: number, imageSrc?: string) {
  return {
    id,
    questionText: `Question ${id}`,
    imageSrc,
    possibleAnswers: [
      { val: 'a', txt: 'one' },
      { val: 'b', txt: 'two' },
    ],
    correctAnswer: 'a',
    category: 'math',
    subcategory: 'algebra',
    createdAt: '2020-01-01T00:00:00.000Z',
  }
}

describe('QuizReview', () => {
  const typesetPromise = vi.fn()

  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubGlobal('MathJax', { typesetPromise })
    TrainingService.questions = [
      makeQuestion(1, 'https://img/1.png'),
      makeQuestion(2),
    ]
    TrainingService.idAnswerMap = { 1: 'b', 2: 'a' }
    TrainingService.idCorrectAnswerMap = { 1: 'a', 2: 'a' }
  })

  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  it('renders each question with the user answer and the correct answer', async () => {
    const wrapper = mount(QuizReview)
    await flushPromises()

    const questions = wrapper.findAll(SELECTORS.question)
    expect(questions).toHaveLength(2)
    expect(questions[0].text()).toContain('Question 1')
    expect(questions[0].text()).toContain('Your answer: b')
    expect(questions[0].text()).toContain('Correct answer: a')
    expect(questions[0].text()).toContain('b. two')
  })

  it('shows a background image only for questions that have an imageSrc', async () => {
    const wrapper = mount(QuizReview)
    await flushPromises()

    const images = wrapper.findAll(SELECTORS.image)
    expect(images[0].attributes('style')).toContain('https://img/1.png')
    expect(images[1].attributes('style') ?? '').not.toContain('background')
  })

  it('typesets every question text and answer with MathJax', async () => {
    mount(QuizReview, { attachTo: document.body })
    await flushPromises()

    expect(typesetPromise).toHaveBeenCalledTimes(1)
    // per question: the text plus two answers
    expect(typesetPromise.mock.calls[0][0]).toHaveLength(6)
  })

  it('logs a MathJax failure instead of throwing', async () => {
    const error = new Error('typeset failed')
    typesetPromise.mockRejectedValue(error)
    const noticeError = vi
      .spyOn(LoggerService, 'noticeError')
      .mockImplementation(() => undefined)
    mount(QuizReview, { attachTo: document.body })
    await flushPromises()

    expect(noticeError).toHaveBeenCalledWith(error)
  })
})
