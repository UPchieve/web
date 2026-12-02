import { backOff } from 'exponential-backoff'
import { EVENTS } from '@/consts'
import router from '@/router'
import store from '@/store'
import AnalyticsService from './AnalyticsService'
import NetworkService, { isNetworkError } from './NetworkService'
import errorFromHttpResponse from '@/utils/error-from-http-response.js'
import ModalService from './ModalService'
import { useAppModalStore } from '@/stores/app/modal'
import { useSessionStore } from '@/stores/session'
import { useAmericaCountsVolunteerStore } from '@/stores/america-counts-volunteer'
import LoggerService from './LoggerService'
import Case from 'case'
import type { CurrentSessionPublic } from '@/types/sessions'

export type Session = any

export const SESSION_ENDED_ERROR_CODE = 'SESSION_ENDED'

class InvalidSubjectTopicError extends Error {
  clientMessage = 'Whoops, that subject and topic combination is wrong!'
}

function isAbsentUser(session: Session) {
  const { student, volunteer } = session
  if (!volunteer) return true

  let isAbsentStudent = true
  let isAbsentVolunteer = true

  for (const message of session.messages) {
    if (
      new Date(message.createdAt).getTime() <
      new Date(session.volunteerJoinedAt).getTime()
    ) {
      // Skip messages that were sent before the volunteer joined.
      continue
    }
    if (message.user === student.id) isAbsentStudent = false
    if (message.user === volunteer.id) isAbsentVolunteer = false
    if (!isAbsentStudent && !isAbsentVolunteer) return false
  }

  return isAbsentStudent || isAbsentVolunteer
}

export default {
  async goToSession(session: { id: string; subTopic: string; type: string }) {
    const { type, subTopic, id } = session
    const path = `/session/${Case.kebab(type)}/${Case.kebab(subTopic)}/${id}`

    if (type && subTopic && id) {
      await router.push(path)
    } else {
      await store.dispatch('user/clearSession')
    }
  },

  async createOrJoinSession(
    topic: string,
    subTopic: string,
    sessionId?: string,
    assignmentId?: string,
    joinedFrom?: string,
    requestedVolunteerId?: string
  ) {
    const {
      data: { isValid },
    } = await NetworkService.getIsSubjectValid(subTopic, topic)
    if (!isValid) {
      throw new InvalidSubjectTopicError(
        `Invalid subject and topic: ${subTopic}, ${topic}`
      )
    }

    if (sessionId) {
      const {
        data: { session, isZwibserveSession },
      } = await NetworkService.joinSession({ sessionId, joinedFrom })
      await store.dispatch('user/updateSession', {
        ...session,
        type: topic,
        subTopic,
        _id: session.id,
      })
      return { session, isZwibserveSession }
    }

    const presessionSurvey = Object.keys(store.state.user.presessionSurvey)
      .length
      ? (store.state.user.presessionSurvey as NonNullable<
          Parameters<typeof NetworkService.newSession>[0]['presessionSurvey']
        >)
      : undefined
    const {
      data: { session, isZwibserveSession },
    } = await NetworkService.newSession({
      sessionType: topic,
      sessionSubTopic: subTopic,
      docEditorVersion: 2,
      assignmentId,
      requestedVolunteerId,
      presessionSurvey,
    })

    // Only attach exclusive metadata when this is actually an exclusive
    // request — regular SESSION_REQUESTED events stay byte-identical to
    // their pre-experiment shape so PostHog doesn't accumulate experiment-
    // specific property definitions on the broader event when we don't
    // need them.
    AnalyticsService.captureEvent(EVENTS.SESSION_REQUESTED, {
      event: EVENTS.SESSION_REQUESTED,
      sessionId: session.id,
      subject: subTopic,
      ...(requestedVolunteerId
        ? { isExclusiveRequest: true, requestedVolunteerId }
        : {}),
    })
    await Promise.all([
      store.dispatch('user/updateSession', {
        ...session,
        type: topic,
        subTopic,
        _id: session.id,
      }),
      store.dispatch('user/clearPresessionSurvey'),
    ])
    await router.replace(store.getters['user/sessionPath'])
    return {
      session,
      isZwibserveSession,
    }
  },

  async endSession(sessionId: string, subTopic: string) {
    try {
      const currentSession = store.state.user.session
      const endSessionResponse = await NetworkService.endSession({ sessionId })
      const updatedSession = {
        ...currentSession,
        ...endSessionResponse.data.session,
      }
      useSessionStore().setLatestSession(updatedSession) // @TODO - Eventually remove duplicate state in latestSession
      store.commit('user/setSession', updatedSession)
      const isSessionStudent =
        store.state.user.user.id === currentSession.student.id
      if (isSessionStudent) {
        useSessionStore().startCooldownInterval()
      }
      useAmericaCountsVolunteerStore().startCooldown()
      AnalyticsService.captureEvent(EVENTS.SESSION_ENDED, {
        event: EVENTS.SESSION_ENDED,
        sessionId: sessionId,
        subject: subTopic,
      })
    } catch (err) {
      if (!isNetworkError(err) || err.message !== 'Session has already ended') {
        throw err
      }
      LoggerService.noticeError(err)
    }
  },

  async endAndExitSession() {
    if (store.state.user.sessionIsEnding) return
    store.commit('user/setSessionIsEnding', true)

    const endedSession = { ...store.state.user.session }
    try {
      await this.endSession(endedSession.id, endedSession.subTopic)

      // Students always go directly to the post-session feedback flow on End.
      // Volunteers stay in the session to leave DMs (existing behavior).
      const canInitiateDms = store.getters['user/isVolunteer']
      if (!canInitiateDms) {
        this.postSessionRedirect(endedSession)
      }
    } catch {
      ModalService.showAlert('Error', 'Could not end session')
    } finally {
      store.commit('user/setSessionIsEnding', false)
      useAppModalStore().hide()
    }
  },

  // replace keeps the ended session's URL out of history, so Back from
  // /feedback does not reload it and bounce straight back to /feedback.
  postSessionRedirect(session: Session) {
    // Redirect to the home page if there is an absent user
    // or if the student was not paired with a tutor.
    if (isAbsentUser(session)) return router.replace('/')
    return router.replace(`/feedback/${session.id}`)
  },

  // A 4xx means this user can't see the session, so retrying won't help.
  async fetchEndedSession(sessionId: string): Promise<Session> {
    const result = await backOff(() => this.getRecapSessionForDms(sessionId), {
      numOfAttempts: 3,
      startingDelay: 500,
      retry: (err) => {
        const status = err?.response?.status
        return !status || status >= 500
      },
    })
    if (!result) throw new Error('Ended session response is incomplete')
    return result.sessionData
  },

  async leaveEndedSession(sessionId: string) {
    const isStillOnSession = () =>
      router.currentRoute.value.name === 'SessionView' &&
      router.currentRoute.value.params.sessionId === sessionId
    try {
      const session = await this.fetchEndedSession(sessionId)
      if (isStillOnSession()) return this.postSessionRedirect(session)
    } catch (err) {
      LoggerService.noticeError(err)
      if (isStillOnSession()) return router.replace('/')
    }
  },

  getCurrentSession() {
    return NetworkService.currentSession()
      .then(
        (
          res
        ):
          | Promise<{ sessionData: Partial<CurrentSessionPublic> }>
          | undefined => {
          if (!res.data || !res.data.sessionId) {
            return Promise.resolve({ sessionData: {} })
          }

          const { sessionId, data } = res.data
          const { type, subTopic } = data

          if (type && subTopic && sessionId) {
            return Promise.resolve({ sessionData: data })
          }
        }
      )
      .catch((resp) => {
        throw errorFromHttpResponse(resp)
      })
  },

  getRecapSessionForDms(sessionId: string) {
    return NetworkService.getRecapSessionForDms({
      sessionId,
    })
      .then((resp) => {
        const { sessionId, data } = resp.data || {}
        if (!data) {
          throw new Error('Recap session response has no data')
        }

        if (data.type && data.subTopic && sessionId) {
          return Promise.resolve({ sessionData: data })
        }
      })
      .catch((resp) => {
        throw errorFromHttpResponse(resp)
      })
  },

  getLatestSession() {
    return NetworkService.latestSession()
      .then((res) => {
        const { data } = res.data || {}
        return Promise.resolve({ sessionData: data })
      })
      .catch((resp) => {
        throw errorFromHttpResponse(resp)
      })
  },

  getTotalSessionsForPair({
    volunteerId,
    studentId,
  }: {
    volunteerId: string
    studentId: string
  }) {
    return NetworkService.getTotalSessionHistory({ volunteerId, studentId })
      .then((res) => {
        return res.data.total
      })
      .catch((error) => {
        throw errorFromHttpResponse(error)
      })
  },
}
