import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import LargeButton from '@/components/LargeButton.vue'
import QuizResults from '@/views/QuizView/QuizResults.vue'

async function mountResults(
  quizResults: { passed: boolean; score: number; isTrainingSubject?: boolean },
  isFirstQuiz: boolean
) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/training/:category/quiz', component: { template: '<div />' } },
    ],
  })
  await router.push('/training/algebraOne/quiz')
  const reloadQuiz = vi.fn()
  const wrapper = mount(QuizResults, {
    props: {
      quizResults: { isTrainingSubject: false, ...quizResults },
      quizLength: 10,
      reloadQuiz,
      isFirstQuiz,
    },
    global: { plugins: [router] },
  })
  await flushPromises()
  return { wrapper, reloadQuiz }
}

describe('QuizResults', () => {
  it('shows the score out of the quiz length', async () => {
    const { wrapper } = await mountResults({ passed: true, score: 9 }, false)
    expect(wrapper.text()).toContain('Score: 9 out of 10 correct.')
  })

  it.each([
    {
      passed: true,
      first: true,
      header: 'You passed!',
      buttons: ['Review answers', 'Go to Dashboard'],
    },
    {
      passed: true,
      first: false,
      header: 'You passed!',
      buttons: ['Review answers', 'Take another quiz'],
    },
    {
      passed: false,
      first: true,
      header: 'You failed this time',
      buttons: ['Review concepts', 'Review answers'],
    },
    {
      passed: false,
      first: false,
      header: 'You failed this time',
      buttons: ['Review concepts', 'Review answers', 'Retake quiz'],
    },
  ])(
    'passed=$passed first=$first renders $buttons',
    async ({ passed, first, header, buttons }) => {
      const { wrapper } = await mountResults({ passed, score: 5 }, first)
      expect(
        wrapper.find('[data-testid="quiz-results-header"]').text()
      ).toContain(header)
      expect(
        wrapper.findAllComponents(LargeButton).map((button) => button.text())
      ).toEqual(buttons)
    }
  )

  it('emits showReview from the review answers button', async () => {
    const { wrapper } = await mountResults({ passed: true, score: 9 }, false)
    await wrapper.find('[data-testid="btn-review-answers"]').trigger('click')
    expect(wrapper.emitted('showReview')).toHaveLength(1)
  })

  it('calls reloadQuiz from the retake button', async () => {
    const { wrapper, reloadQuiz } = await mountResults(
      { passed: false, score: 3 },
      false
    )
    await wrapper.find('[data-testid="quiz-results-retake"]').trigger('click')
    expect(reloadQuiz).toHaveBeenCalledOnce()
  })
})
