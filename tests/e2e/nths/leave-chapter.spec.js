import { test, expect } from '@playwright/test'
import { getClient } from '../db.ts'
import { loginAs, loginVolunteer } from '../utils.ts'
import { addNthsMember, createNthsPresident } from '../nths-utils.ts'
import { NTHSChapterHQPage } from '../page-object-models/nths-chapter-hq.js'
import { VolunteerOccupations } from '@/services/VolunteerService'

test.describe('Leaving an NTHS chapter', () => {
  const dbClient = getClient()

  test('a member who is no longer in high school leaves from the Chapter HQ notice', async ({
    browser,
    page,
  }) => {
    const { president, chapter } = await createNthsPresident(dbClient)
    const member = await addNthsMember(dbClient, {
      groupId: chapter.groupId,
      occupation: VolunteerOccupations.UNDERGRAD_STUDENT,
    })
    await loginAs(page, member)

    const hq = new NTHSChapterHQPage(page)
    await hq.goHome()
    await hq.noticeLeaveButton.click()
    await hq.confirmLeaveButton.click()

    await page.waitForURL('**/dashboard')
    const { volunteerPage: presidentPage } = await loginVolunteer(
      browser,
      president
    )
    const presidentHq = new NTHSChapterHQPage(presidentPage)
    await presidentHq.goManage()
    await expect(presidentHq.memberRow(president.id)).toBeVisible()
    await expect(presidentHq.memberRow(member.id)).toHaveCount(0)
  })
})
