import { test, expect } from '../fixtures'
import { control, loginAs, setFeatureFlags } from '../utils'
import { isMobileViewport, openSidebar } from '../utils/viewport'
import { collectPageErrors } from '../utils/page-errors'

test.describe('Student dashboard', () => {
  let errors: string[]

  test.beforeEach(async ({ page, student }) => {
    errors = collectPageErrors(page)
    await setFeatureFlags(page, {})
    await loginAs(page, student)
    if (isMobileViewport(page)) {
      await page.getByTestId('download-app-close-button').click()
    }
  })

  test.afterEach(() => {
    expect(errors).toEqual([])
  })

  test('renders the main dashboard sections', async ({ page }) => {
    await expect(page.getByTestId('student-dashboard')).toBeVisible()

    // A new student has no grade level, so the task replaces the banner until dismissed.
    const gradeLevelTask = page.getByTestId('grade-level-select')
    await expect(gradeLevelTask).toBeVisible()
    await (await control(page, 'grade-level-dismiss-button', 'button')).click()
    await expect(page.getByTestId('dashboard-banner')).toBeVisible()

    const mathCard = page.getByTestId('math-subject-card')
    await expect(mathCard).toBeVisible()
    await expect(mathCard.getByTestId('start-chat')).toBeVisible()
  })

  test('navigates to other views from the sidebar', async ({ page }) => {
    await openSidebar(page)
    await (await control(page, 'my-progress-sidebar-link', 'link')).click()
    await page.waitForURL('**/sessions/progress')
    await expect(page.getByTestId('progress-reports')).toBeVisible()

    await openSidebar(page)
    await (await control(page, 'dashboard-sidebar-link', 'link')).click()
    await page.waitForURL('**/dashboard')
    await expect(page.getByTestId('student-dashboard')).toBeVisible()
  })
})
