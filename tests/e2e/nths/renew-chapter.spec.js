import { test, expect } from '@playwright/test'
import { getClient } from '../db.ts'
import { loginAs } from '../utils.ts'
import { addNthsMember, createNthsPresident } from '../nths-utils.ts'
import { NTHSChapterHQPage } from '../page-object-models/nths-chapter-hq.js'
import { VolunteerOccupations } from '@/services/VolunteerService'

const DAY_MS = 24 * 60 * 60 * 1000

test.describe('Keeping an NTHS chapter going for another year', () => {
  const dbClient = getClient()
  let aYearAgo

  test.beforeEach(() => {
    aYearAgo = new Date(Date.now() - 365 * DAY_MS)
  })

  test('a returning president renews their chapter from Chapter HQ', async ({
    page,
  }) => {
    // Fails from 12:00 UTC on January 1 to 12:00 UTC on January 2, when no renewal can be open.
    const { president } = await createNthsPresident(dbClient, {
      chapterCreatedAt: aYearAgo,
      hasRenewed: false,
    })
    await loginAs(page, president)

    const hq = new NTHSChapterHQPage(page)
    await hq.goHome()
    await hq.acceptPresidencyFromBanner()

    await page.reload()
    await expect(hq.copyButton).toBeVisible()
    await expect(hq.renewalBanner).toHaveCount(0)
  })

  test('a member steps up as president when nobody can manage the chapter', async ({
    page,
  }) => {
    const { president, chapter } = await createNthsPresident(dbClient, {
      chapterCreatedAt: aYearAgo,
    })
    await dbClient.query(
      'UPDATE volunteer_occupations SET occupation = $1 WHERE user_id = $2',
      [VolunteerOccupations.UNDERGRAD_STUDENT, president.id]
    )
    const member = await addNthsMember(dbClient, { groupId: chapter.groupId })
    await loginAs(page, member)

    const hq = new NTHSChapterHQPage(page)
    await hq.goHome()
    await hq.acceptPresidencyFromBanner()

    await expect(hq.startOrientationButton).toBeVisible()
    // Only a chapter admin is offered orientation.
    await page.reload()
    await expect(hq.startOrientationButton).toBeVisible()
  })
})
