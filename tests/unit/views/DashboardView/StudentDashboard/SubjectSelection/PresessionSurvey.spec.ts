import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { page, userEvent } from 'vitest/browser'
import PresessionSurvey from '@/views/DashboardView/StudentDashboard/SubjectSelection/PresessionSurvey.vue'
import {
  caresChoices,
  caresQuestion,
  goalQuestion,
} from '../../../../fixtures/surveys'

describe('PresessionSurvey', () => {
  enableAutoUnmount(afterEach)

  const mountSurvey = () => {
    mount(PresessionSurvey, {
      attachTo: document.body,
      props: {
        subject: 'algebraOne',
        surveyDefinition: {
          survey: [caresQuestion, goalQuestion],
          surveyId: 1,
          surveyTypeId: 1,
        },
      },
    })
  }

  it('asks a scale question with five numbered choices', async () => {
    mountSurvey()

    await expect.poll(() => caresChoices().elements()).toHaveLength(5)
  })

  it('lets the student pick a number and go on', async () => {
    mountSurvey()

    await userEvent.click(page.getByText('Somewhat'))

    await expect.element(caresChoices().nth(2)).toBeChecked()
    await expect
      .element(page.getByTestId('presession-next-button'))
      .toBeEnabled()
  })

  it('lets a keyboard user pick a number and go on', async () => {
    mountSurvey()

    await expect.element(caresChoices().first()).toBeInTheDocument()
    caresChoices().first().element().focus()
    await userEvent.keyboard('{ArrowRight}')

    await expect.element(caresChoices().nth(1)).toBeChecked()
    await expect
      .element(page.getByTestId('presession-next-button'))
      .toBeEnabled()
  })
})
