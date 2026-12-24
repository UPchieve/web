import { test, expect } from '@playwright/test'
import { getClient } from '../db.ts'
import { loginAs } from '../utils.ts'
import { approveNthsApplication, createHighSchoolCoach } from '../nths-utils.ts'
import { NTHSChapterHQPage } from '../page-object-models/nths-chapter-hq.js'

test.describe('NTHS chapter founding', () => {
  const dbClient = getClient()

  test('an approved applicant starts their chapter from the dashboard and lands in Chapter HQ', async ({
    page,
  }) => {
    const applicant = await createHighSchoolCoach(dbClient)
    await approveNthsApplication(dbClient, applicant.id)
    await loginAs(page, applicant)

    await page.getByTestId('start-chapter-link').click()

    await page.waitForURL('**/groups/home')
    const hq = new NTHSChapterHQPage(page)
    await expect(hq.startOrientationButton).toBeVisible()
    // Only a chapter admin is offered orientation.
    await page.reload()
    await expect(hq.startOrientationButton).toBeVisible()
  })
})
