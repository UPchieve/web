import { test, expect } from '@playwright/test'
import { getClient } from '../db'
import {
  control,
  createVolunteer,
  loginAs,
  setFeatureFlags,
  type VolunteerUser,
} from '../utils'
import { openSidebar } from '../utils/viewport'
import { collectPageErrors } from '../utils/page-errors'

test.describe('Volunteer dashboard', () => {
  let volunteer: VolunteerUser
  let errors: string[]

  test.beforeAll(async () => {
    volunteer = await createVolunteer(getClient())
  })

  test.beforeEach(async ({ page }) => {
    errors = collectPageErrors(page)
    await setFeatureFlags(page, {})
    await loginAs(page, volunteer)
  })

  test.afterEach(() => {
    expect(errors).toEqual([])
  })

  test('renders the main dashboard sections', async ({ page }) => {
    await expect(page.getByTestId('volunteer-dashboard-banner')).toBeVisible()
    await expect(page.getByTestId('no-students-waiting-message')).toBeVisible()
  })

  test('navigates to other views from the sidebar', async ({ page }) => {
    await openSidebar(page)
    await (await control(page, 'calendar-sidebar-link', 'link')).click()
    await page.waitForURL('**/calendar')
    await expect(page.getByTestId('save-availability-button')).toBeVisible()

    await openSidebar(page)
    await (await control(page, 'training-link', 'link')).click()
    await page.waitForURL('**/training')
    await expect(page.getByTestId('subject-certifications')).toBeVisible()

    await openSidebar(page)
    await (await control(page, 'dashboard-sidebar-link', 'link')).click()
    await page.waitForURL('**/dashboard')
    await expect(page.getByTestId('volunteer-dashboard-banner')).toBeVisible()
  })
})
