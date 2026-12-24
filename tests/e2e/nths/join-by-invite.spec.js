import { test, expect } from '@playwright/test'
import { getClient } from '../db.ts'
import { createStudent, loginAs, loginVolunteer } from '../utils.ts'
import { createHighSchoolCoach, createNthsPresident } from '../nths-utils.ts'
import { isMobileViewport } from '../utils/viewport'
import { NTHSChapterHQPage } from '../page-object-models/nths-chapter-hq.js'
import { NTHSInvitePage } from '../page-object-models/nths-invite.js'

test.describe('NTHS chapter invite', () => {
  const dbClient = getClient()

  test('a signed-in coach joins from the invite link and lands in Chapter HQ', async ({
    browser,
    page,
  }) => {
    const { president, chapter } = await createNthsPresident(dbClient)
    const coach = await createHighSchoolCoach(dbClient)
    await loginAs(page, coach)

    const invite = new NTHSInvitePage(page)
    await invite.goto(chapter.inviteCode)
    await invite.confirmAccountButton.click()
    await invite.codeOfConductCheckbox.check()
    await invite.goToChapterHQButton.click()

    await page.waitForURL('**/groups/home')
    await expect(new NTHSChapterHQPage(page).copyButton).toBeVisible()
    const { volunteerPage: presidentPage } = await loginVolunteer(
      browser,
      president
    )
    const presidentHq = new NTHSChapterHQPage(presidentPage)
    await presidentHq.goManage()
    await expect(presidentHq.memberRow(coach.id)).toBeVisible()
  })

  test('a student with no coach account joins from the invite link and becomes a coach in the chapter', async ({
    browser,
    page,
  }) => {
    const { president, chapter } = await createNthsPresident(dbClient)
    const student = await createStudent(dbClient, { gradeLevel: '10th' })
    await loginAs(page, student)

    const invite = new NTHSInvitePage(page)
    await invite.goto(chapter.inviteCode)
    // On phones the get-the-app banner covers the page's Continue button.
    if (isMobileViewport(page))
      await page.getByTestId('download-app-close-button').click()
    await invite.confirmAccountButton.click()
    await invite.codeOfConductCheckbox.check()
    await invite.goToChapterHQButton.click()

    await page.waitForURL('**/groups/home')
    // Only a coach reaches Chapter HQ, and one who hasn't finished screening gets
    // this notice in place of the chapter's details.
    await page.reload()
    await expect(page.getByTestId('hide-page-content')).toBeVisible()
    const { volunteerPage: presidentPage } = await loginVolunteer(
      browser,
      president
    )
    const presidentHq = new NTHSChapterHQPage(presidentPage)
    await presidentHq.goManage()
    await expect(presidentHq.memberRow(student.id)).toBeVisible()
  })
})
