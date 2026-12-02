import { test, expect } from '../fixtures'
import { getClient } from '../db'
import {
  control,
  createStudent,
  createVolunteer,
  endSessionsFor,
  getSessionRow,
  loginStudent,
  requestSession,
  type StudentUser,
} from '../utils'
import type { Browser, Page, Route } from '@playwright/test'
import { Login } from '../page-object-models/login'
import { StudentDashboard } from '../page-object-models/student-dashboard'

const dbClient = getClient()

// In-app logout, then the login form reached through the app's own link, so
// the page never reloads and any state left in client stores survives.
async function logoutAndOpenLogin(page: Page) {
  if (new StudentDashboard(page).isMobile) {
    await page.getByTestId('mobile-header-hamburger').click()
  }
  await (await control(page, 'sidebar-user-menu', 'button')).click()
  await (await control(page, 'menu-row-logout', 'button')).click()
  await page.waitForURL('**/logout')
  await (await control(page, 'logout-login-link', 'link')).click()
  await page.waitForURL('**/login')
}

async function loginInPlace(
  page: Page,
  user: { email: string; password: string }
) {
  await new Login(page).loginWith(user)
  await page.waitForURL('**/dashboard')
}

const userMenu = (page: Page) => page.getByTestId('sidebar-user-menu')
const rejoinHeader = (page: Page) => page.getByTestId('rejoin-session-header')

// Student A signs in and requests a session, then returns to the dashboard
// without a reload so the app shows A's waiting session as a rejoin header.
async function signInWithWaitingSession(
  browser: Browser,
  student: StudentUser
) {
  const { studentContext, studentPage, studentDashboard } = await loginStudent(
    browser,
    student
  )
  await requestSession(studentDashboard, {
    topic: 'prealgebra',
    subject: 'math',
  })
  await studentPage.goBack()
  await studentPage.waitForURL('**/dashboard')
  await expect(rejoinHeader(studentPage)).toBeVisible()
  await expect(userMenu(studentPage)).toContainText(student.firstName)
  return { studentContext, studentPage }
}

// The app refetches the current session on every route change, which would
// hide a session left over from before logout. Hold that request until
// release() so the checks see only what logout cleared.
async function holdCurrentSessionFetch(page: Page) {
  const held: Route[] = []
  await page.route('**/api/session/current', (route) => {
    held.push(route)
  })
  return async function release() {
    await Promise.all(held.map((route) => route.fallback()))
    await page.unroute('**/api/session/current')
  }
}

const sameTabTest = test.extend<{ studentAPage: Page; studentB: StudentUser }>({
  studentAPage: async ({ browser, student }, use) => {
    const { studentContext, studentPage } = await signInWithWaitingSession(
      browser,
      student
    )
    await use(studentPage)
    await studentContext.close()
  },
  // Playwright reads a fixture's dependencies from this destructuring.
  // eslint-disable-next-line no-empty-pattern
  studentB: async ({}, use) => {
    const studentB = await createStudent(dbClient)
    await use(studentB)
    await endSessionsFor(dbClient, studentB.id)
  },
})

test.describe('Logout then sign in as someone else in the same tab', () => {
  sameTabTest(
    'a second student sees none of the first student state',
    async ({ studentAPage: page, student: studentA, studentB }) => {
      await logoutAndOpenLogin(page)
      const release = await holdCurrentSessionFetch(page)
      await loginInPlace(page, studentB)
      if (new StudentDashboard(page).isMobile) {
        await page.getByTestId('download-app-close-button').click()
      }

      await expect(page.getByTestId('student-dashboard')).toBeVisible()
      await expect(userMenu(page)).toContainText(studentB.firstName)
      await expect(userMenu(page)).not.toContainText(studentA.firstName)
      await expect(rejoinHeader(page)).toBeHidden()
      await release()

      // B can start their own session.
      const { sessionId } = await new StudentDashboard(page).createSessionFor({
        subject: 'math',
        topic: 'prealgebra',
      })
      expect((await getSessionRow(dbClient, sessionId)).student_id).toBe(
        studentB.id
      )
    }
  )

  sameTabTest(
    'a volunteer sees none of the student state',
    async ({ studentAPage: page, student: studentA }) => {
      const volunteer = await createVolunteer(dbClient)
      await logoutAndOpenLogin(page)
      const release = await holdCurrentSessionFetch(page)
      await loginInPlace(page, volunteer)

      await expect(userMenu(page)).toContainText(volunteer.firstName)
      await expect(userMenu(page)).not.toContainText(studentA.firstName)
      await expect(rejoinHeader(page)).toBeHidden()
      await expect(page.getByTestId('student-dashboard')).toBeHidden()
      await release()
    }
  )
})
