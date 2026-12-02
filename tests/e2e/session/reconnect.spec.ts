import { expect, test } from '../fixtures'
import { getClient } from '../db'
import {
  createVolunteer,
  getSessionRow,
  loginAs,
  loginStudent,
  withCertifications,
} from '../utils'
import { SessionView } from '../page-object-models/session-view.js'
import { VolunteerDashboard } from '../page-object-models/volunteer-dashboard.js'
import type { WebSocketRoute } from '@playwright/test'

const dbClient = getClient()

test('chat keeps flowing both ways after the volunteer loses and regains the connection', async ({
  browser,
  student,
}) => {
  // Two sign-ins, a session, and a reconnect with socket.io backoff.
  test.slow()
  const volunteer = await createVolunteer(dbClient)
  await withCertifications(dbClient, {
    userId: volunteer.id,
    certificationNames: ['prealgebra'],
  })

  const { studentContext, studentPage, studentDashboard } = await loginStudent(
    browser,
    student
  )
  const studentSessionView = new SessionView(studentPage)

  // Routes only catch sockets opened after they are set, so they go in before
  // the volunteer signs in. Going offline also closes the open sockets, since
  // an established websocket survives setOffline.
  const volunteerContext = await browser.newContext()
  let isOffline = false
  const sockets: WebSocketRoute[] = []
  await volunteerContext.routeWebSocket(/\/socket\.io\//, (ws) => {
    if (isOffline) return ws.close()
    sockets.push(ws, ws.connectToServer())
  })
  const volunteerPage = await volunteerContext.newPage()
  await loginAs(volunteerPage, volunteer)
  const volunteerSessionView = new SessionView(volunteerPage)

  const { sessionId } = await studentDashboard.createSessionFor({
    subject: 'math',
    topic: 'prealgebra',
  })
  if (!studentDashboard.isMobile) {
    await studentDashboard.dismissNotificationModal()
  }
  await new VolunteerDashboard(volunteerPage).joinSessionFor(sessionId)

  const beforeStudent = `before from ${student.firstName}`
  await studentSessionView.sendMessage(beforeStudent)
  await volunteerSessionView.hasMessage(beforeStudent)
  const beforeVolunteer = `before from ${volunteer.firstName}`
  await volunteerSessionView.sendMessage(beforeVolunteer)
  await studentSessionView.hasMessage(beforeVolunteer)

  isOffline = true
  await volunteerContext.setOffline(true)
  await Promise.all(sockets.map((socket) => socket.close()))
  // The chat shows its connecting state while the socket is down.
  await expect(volunteerPage.getByTestId('chat-connecting')).toBeVisible()

  // A message sent while the volunteer is away is replayed after reconnect.
  const whileAway = `while away from ${student.firstName}`
  await studentSessionView.sendMessage(whileAway)

  isOffline = false
  await volunteerContext.setOffline(false)
  // socket.io backs off up to 5 s between reconnect attempts.
  await expect(volunteerPage.getByTestId('chat-connecting')).toBeHidden({
    timeout: 20_000,
  })

  await volunteerSessionView.hasMessage(whileAway)
  const afterVolunteer = `after from ${volunteer.firstName}`
  await volunteerSessionView.sendMessage(afterVolunteer)
  await studentSessionView.hasMessage(afterVolunteer)
  const afterStudent = `after from ${student.firstName}`
  await studentSessionView.sendMessage(afterStudent)
  await volunteerSessionView.hasMessage(afterStudent)

  expect(volunteerPage.url()).toContain(sessionId)
  expect(studentPage.url()).toContain(sessionId)
  expect((await getSessionRow(dbClient, sessionId)).ended_at).toBeNull()

  await studentContext.close()
  await volunteerContext.close()
})
