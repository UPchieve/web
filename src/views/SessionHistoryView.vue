<template>
  <div class="session-history">
    <div class="header-container">
      <h1>
        {{ title }}
        <a
          v-if="isFilteredFromSession"
          class="uc-link ml-4"
          @click="clearFilters"
          >See all session history</a
        >
      </h1>
      <p>
        {{
          isVolunteer
            ? 'On this page you can review your past sessions on UPchieve'
            : `On this page you can review your past sessions on UPchieve and favorite
        your preferred Academic Coaches. We'll do our best to pair you with your
        favorited coaches when they're available.`
        }}
      </p>
    </div>
    <div v-if="!isFilteredFromSession" class="filters">
      <form @submit.prevent="filter" class="filters-form" autocomplete="off">
        <FormSearchableSelect
          v-model="filters.firstName"
          name="firstName"
          :placeholder="`${isVolunteer ? 'Student' : 'Coach'} First Name`"
          :is-required="false"
          :options="firstNames"
          @update:modelValue="filter"
          class="filter-input"
        />
        <form-select
          v-if="subjectsByTopics.length"
          v-model="filters.subjectName"
          name="subject"
          class="filter-input"
          placeholder="Subject"
          :options="filterBySubjectOptions"
          :multiple="false"
          groupField="topicName"
          group="subjects"
          @update:modelValue="filter"
        />
        <FormCheckBox
          class="unread-dms-checkbox"
          name="unread-dms-checkbox"
          label="Sessions with unread messages"
          :model-value="filters.hasUnreadDMs"
          :is-required="false"
          @update:model-value="onChangeUnreadDMs"
        />
        <button type="button" class="clear-filters" @click="clearFilters">
          Clear all
        </button>
      </form>
    </div>

    <div v-if="!mobileMode" class="session-container">
      <section>
        <div class="spacing--grid spacing--grid-4 session-list__headers">
          <span>SUBJECT</span>
          <span>DATE</span>
          <span>{{ isVolunteer ? 'STUDENT' : 'COACH' }}</span>
          <span></span>
        </div>
        <div v-if="error" class="info">
          {{ error }}
        </div>
        <loader
          v-else-if="isFetchingSessions"
          message="Retrieving your session history"
          class="session-history-loader"
        />
        <div v-else-if="!sessions.length" class="info">
          You haven't had any sessions matching the filters.
        </div>
        <ul class="session-list" v-else>
          <li v-for="(session, index) in sessions" :key="session.id">
            <div class="session-list__session session-list__session--grid-4">
              <div class="session-list__subject-container">
                <img
                  :src="session.topicIconLink"
                  :alt="`${session.topic} icon`"
                  class="subject-icon"
                />
                <div class="subject-name-container">
                  <div class="subject">{{ session.subject }}</div>
                  <span class="subject-time-tutored">
                    {{ getSessionDuration(session.timeTutored) }} minutes</span
                  >
                </div>
              </div>
              <p class="session-list__created-at">
                {{ getSessionTime(session.createdAt) }}
              </p>
              <div class="session-list__partner-name-container">
                <favoriting-toggle
                  v-if="isStudent && session.volunteerId !== userId"
                  :initialIsFavorite="session.isFavorited"
                  :volunteerName="session.volunteerFirstName"
                  :volunteerId="session.volunteerId"
                  v-on:change-favorited="updateFavoritedVolunteers"
                />
                <span class="session-list__partner-name">
                  {{
                    isVolunteer
                      ? session.studentId === userId
                        ? 'You'
                        : session.studentFirstName
                      : session.volunteerId === userId
                        ? 'You'
                        : session.volunteerFirstName
                  }}
                </span>
              </div>
              <div class="session-list__session-recap">
                <request-coach-button
                  :volunteerId="session.volunteerId"
                  :volunteerName="session.volunteerFirstName"
                  :subject="{
                    topicName: session.topic,
                    displayName: session.subject,
                  }"
                  :pastSessionId="session.id"
                  sourceView="session-history"
                  backText="Session History"
                  class="request-tutor-button"
                  >Request
                  {{ session.volunteerFirstName }} again</request-coach-button
                >
                <large-button
                  variant="outlined"
                  @click="
                    routeToSessionRecap(
                      session.id,
                      sessionsWithUnreadDMs.includes(session.id)
                    )
                  "
                  ><span v-if="sessionsWithUnreadDMs.includes(session.id)"
                    ><bell-icon class="bell-icon" />New Message</span
                  ><span v-else>Session Recap</span></large-button
                >
              </div>
            </div>
            <div class="border--thin" v-if="index !== 5"></div>
          </li>
        </ul>
        <footer class="page-actions-container">
          <div class="page-actions">
            <button
              type="button"
              @click="goToPreviousPage"
              :class="{ 'page-actions__stepper--disabled': isFirstPage }"
              class="page-actions__stepper"
              :disabled="isFirstPage"
            >
              <caret-icon class="caret caret--previous" /><span>Previous</span>
            </button>
            <div class="page-numbers">
              <span class="page-num page-num--active">
                {{ page }}
              </span>
            </div>
            <button
              type="button"
              @click="goToNextPage"
              :class="{ 'page-actions__stepper--disabled': isLastPage }"
              class="page-actions__stepper"
              :disabled="isLastPage"
            >
              <span>Next</span><caret-icon class="caret caret--next" />
            </button>
          </div>
        </footer>
      </section>
    </div>
    <div v-if="mobileMode">
      <div class="mobile-container">
        <section>
          <div v-if="error" class="info">
            {{ error }}
          </div>
          <loader
            v-else-if="isFetchingSessions"
            message="Retrieving your session history"
            class="session-history-loader"
          />
          <div v-else-if="!sessions.length" class="info">
            You don't haven't had any sessions matching the filters.
          </div>
          <ul v-else class="mobile-session-list">
            <li
              v-for="(session, index) in sessions"
              :key="session.id"
              @click="
                routeToSessionRecap(
                  session.id,
                  sessionsWithUnreadDMs.includes(session.id)
                )
              "
            >
              <div class="mobile-session-list__session">
                <div class="mobile-session-list__subject-container">
                  <img
                    :src="session.topicIconLink"
                    :alt="`${session.topic} icon`"
                    class="mobile-subject-icon"
                  />
                  <div class="mobile-subject-name-container">
                    <div class="mobile-subject">{{ session.subject }}</div>
                    <span class="mobile-subject-time-tutored">
                      {{ getSessionDuration(session.timeTutored) }}
                      minutes</span
                    >
                  </div>
                </div>
                <div class="mobile-session-list__createdAt-container">
                  <div class="mobile-session-list__partner-name-container">
                    <favoriting-toggle
                      v-if="isStudent && session.volunteerId !== userId"
                      :initialIsFavorite="session.isFavorited"
                      :volunteerName="session.volunteerFirstName"
                      :volunteerId="session.volunteerId"
                      v-on:change-favorited="updateFavoritedVolunteers"
                      @click.stop
                    />
                    <span class="mobile-session-list__partner-name">
                      {{
                        isVolunteer
                          ? session.studentId === userId
                            ? 'You'
                            : session.studentFirstName
                          : session.volunteerId === userId
                            ? 'You'
                            : session.volunteerFirstName
                      }}
                    </span>
                  </div>
                  <span class="mobile-session-list__created-at">
                    {{ getSessionTimeForMobile(session.createdAt) }}</span
                  >
                  <request-coach-button
                    :volunteerId="session.volunteerId"
                    :volunteerName="session.volunteerFirstName"
                    :subject="{
                      topicName: session.topic,
                      displayName: session.subject,
                    }"
                    :pastSessionId="session.id"
                    sourceView="session-history"
                    backText="Session History"
                    class="request-tutor-button request-tutor-button--mobile"
                    >Request session with
                    {{ session.volunteerFirstName }}</request-coach-button
                  >
                </div>
                <caret-icon class="caret caret--next mobile-caret" />
              </div>
              <div class="border--thin" v-if="index !== 5"></div>
            </li>
          </ul>
          <footer class="page-actions-container">
            <div class="page-actions">
              <button
                type="button"
                @click="goToPreviousPage"
                :class="isFirstPage && 'page-actions__stepper--disabled'"
                class="page-actions__stepper"
                :disabled="isFirstPage"
              >
                <caret-icon class="caret caret--previous" />
              </button>
              <div class="page-numbers">
                <span class="page-num page-num--active">
                  {{ page }}
                </span>
              </div>
              <button
                type="button"
                @click="goToNextPage"
                :class="isLastPage && 'page-actions__stepper--disabled'"
                class="page-actions__stepper"
                :disabled="isLastPage"
              >
                <caret-icon class="caret caret--next" />
              </button>
            </div>
          </footer>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeMount, ref, watch } from 'vue'
import { useRoute, useRouter, type LocationQueryValue } from 'vue-router'
import { storeToRefs } from 'pinia'
import { isAxiosError } from 'axios'
import type { SessionForSessionHistoryPublic } from '@upchieve/api-contracts/sessions'
import { dayjs } from '@/utils/time-utils'
import { useUserStore } from '@/stores/user'
import { useDirectMessagesStore } from '@/stores/direct-messages'
import { useSubjectsStore } from '@/stores/subjects'
import { useAppStore } from '@/stores/app'
import { useSessionStore } from '@/stores/session'
import { EVENTS } from '@/consts'
import CaretIcon from '@/assets/caret.svg'
import AnalyticsService from '@/services/AnalyticsService'
import LoggerService from '@/services/LoggerService'
import NetworkService from '@/services/NetworkService'
import FavoritingToggle from '@/components/FavoritingToggle.vue'
import FormCheckBox from '@/components/FormCheckBox.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import FormSearchableSelect from '@/components/FormInputs/FormSearchableSelect.vue'
import LargeButton from '@/components/LargeButton.vue'
import Loader from '@/components/Loader.vue'
import BellIcon from '@/assets/BellIcon.svg'
import RequestCoachButton from '@/components/RequestCoachButton.vue'

const route = useRoute()
const router = useRouter()
const { mobileMode } = storeToRefs(useAppStore())
const { subjectsByTopics } = storeToRefs(useSubjectsStore())
const { sessionsWithUnreadDMs } = storeToRefs(useDirectMessagesStore())
const { isVolunteer, isStudent, user } = storeToRefs(useUserStore())
const { sessionPartner } = storeToRefs(useSessionStore())

const sessionLimitPerPage = 5
const sessions = ref<SessionForSessionHistoryPublic[]>([])
const filteredSessions = ref<SessionForSessionHistoryPublic[]>([])
const allSessions = ref<SessionForSessionHistoryPublic[]>([])
const filters = ref({
  firstName: '',
  subjectName: '',
  studentId: '',
  volunteerId: '',
  hasUnreadDMs: false,
})
const page = ref(1)
const isFetchingSessions = ref(false)
const isLastPage = ref(false)
const error = ref('')

const userId = computed(() => user.value.id)

const filterBySubjectOptions = computed(() => {
  /**
   * when there are duplicate subject displayNames (e.g. `Applications` in College Counseling),
   * we only want to show one in the drop down. it's fine to drop the other since we query history
   * by displayName, not id
   */
  return subjectsByTopics.value.map((topic) => {
    const dedupedSubjects = [
      ...new Set(topic.subjects.map(({ displayName }) => displayName)),
    ]
    return {
      ...topic,
      subjects: dedupedSubjects,
    }
  })
})
const isFirstPage = computed(() => page.value === 1)
const isFilteredFromSession = computed(
  () => !!(route.query.studentId && route.query.volunteerId)
)
const title = computed(() =>
  isFilteredFromSession.value
    ? `Session History with ${sessionPartner.value?.firstname}`
    : `Session History`
)
const firstNames = computed(() => {
  const firstName = isVolunteer.value
    ? 'studentFirstName'
    : 'volunteerFirstName'
  return [...new Set(allSessions.value.map((session) => session[firstName]))]
})

function queryText(value: LocationQueryValue | LocationQueryValue[]) {
  return typeof value === 'string' ? value : ''
}

function setStateFromQuery(query: typeof route.query) {
  page.value = parseInt(queryText(query.page)) || 1
  filters.value.firstName = queryText(query.firstName)
  filters.value.subjectName = queryText(query.subjectName)
  filters.value.studentId = queryText(query.studentId)
  filters.value.volunteerId = queryText(query.volunteerId)
  filters.value.hasUnreadDMs = query.hasUnreadDMs === 'true'
}

function navigateTo({ page: nextPage }: { page: number }) {
  router
    .push({
      query: {
        page: nextPage,
        firstName: filters.value.firstName,
        subjectName: filters.value.subjectName,
        studentId: filters.value.studentId,
        volunteerId: filters.value.volunteerId,
        hasUnreadDMs: String(filters.value.hasUnreadDMs),
      },
    })
    .catch(() => {})
}

function applyFilter() {
  const { firstName, subjectName, studentId, volunteerId, hasUnreadDMs } =
    filters.value
  filteredSessions.value = allSessions.value.filter((session) => {
    const matchesName =
      !firstName ||
      session[isVolunteer.value ? 'studentFirstName' : 'volunteerFirstName'] ===
        firstName
    const matchesSubject = !subjectName || session.subject === subjectName
    const matchesStudent = !studentId || session.studentId === studentId
    const matchesVolunteer = !volunteerId || session.volunteerId === volunteerId
    const matchesUnreadDMs =
      !hasUnreadDMs || sessionsWithUnreadDMs.value.includes(session.id)
    return (
      matchesName &&
      matchesSubject &&
      matchesStudent &&
      matchesVolunteer &&
      matchesUnreadDMs
    )
  })
}

function goToNextPage() {
  if (isLastPage.value) return

  AnalyticsService.captureEvent(EVENTS.USER_CLICKED_NEXT_SESSION_HISTORY_PAGE)
  navigateTo({ page: page.value + 1 })
}

function goToPreviousPage() {
  if (isFirstPage.value) return

  AnalyticsService.captureEvent(
    EVENTS.USER_CLICKED_PREVIOUS_SESSION_HISTORY_PAGE
  )
  navigateTo({ page: page.value - 1 })
}

function filter() {
  navigateTo({ page: 1 })
}

function onChangeUnreadDMs(hasUnreadDMs: boolean) {
  filters.value.hasUnreadDMs = hasUnreadDMs
  filter()
}

function clearFilters() {
  filters.value.firstName = ''
  filters.value.subjectName = ''
  filters.value.studentId = ''
  filters.value.volunteerId = ''
  filters.value.hasUnreadDMs = false
  page.value = 1
  filter()
}

function paginate() {
  const start = (page.value - 1) * sessionLimitPerPage
  const end = page.value * sessionLimitPerPage
  isLastPage.value = end >= filteredSessions.value.length
  sessions.value = filteredSessions.value.slice(start, end)
}

async function fetchSessionHistory() {
  isFetchingSessions.value = true
  try {
    const queryFilters = {
      [`${isVolunteer.value ? 'student' : 'volunteer'}FirstName`]:
        filters.value.firstName,
      subjectName: filters.value.subjectName,
      studentId: filters.value.studentId,
      volunteerId: filters.value.volunteerId,
    }
    const {
      data: { pastSessions },
    } = await NetworkService.getSessionHistory(queryFilters)
    allSessions.value = pastSessions

    applyFilter()
    paginate()
  } catch (e) {
    if (!isAxiosError<{ err: string }>(e) || !e.response) throw e
    LoggerService.noticeError(e.response.data.err)
    error.value = 'We were unable to load your history. Please try again later.'
  } finally {
    isFetchingSessions.value = false
  }
}

function getSessionTime(sessionCreatedAt: string) {
  return dayjs(sessionCreatedAt).format('l @ h:mm A')
}

function getSessionTimeForMobile(sessionCreatedAt: string) {
  return dayjs(sessionCreatedAt).format('l h:mm A')
}

function getSessionDuration(timeTutored: number) {
  return Math.ceil(timeTutored / (1000 * 60))
}

function updateFavoritedVolunteers(volunteerId: string, isFavorited: boolean) {
  sessions.value = sessions.value.map((session) => ({
    ...session,
    isFavorited:
      session.volunteerId === volunteerId ? isFavorited : session.isFavorited,
  }))
}

function routeToSessionRecap(sessionId: string, hasNewMessage: boolean) {
  if (hasNewMessage && isStudent.value) {
    AnalyticsService.captureEvent(EVENTS.STUDENT_CLICKED_NEW_MESSAGE)
  } else if (hasNewMessage && isVolunteer.value) {
    AnalyticsService.captureEvent(EVENTS.VOLUNTEER_CLICKED_NEW_MESSAGE)
  }
  router.push(`/sessions/${sessionId}/recap`)
}

watch(
  () => route.query,
  (query) => {
    setStateFromQuery(query)
    applyFilter()
    paginate()
  }
)

setStateFromQuery(route.query)
onBeforeMount(fetchSessionHistory)

defineExpose({ filters })
</script>

<style lang="scss" scoped>
a {
  text-decoration: none;
}

ul {
  padding: 0px;
  height: 100%;
  margin: auto;
  list-style-type: none;
}
.session-history {
  padding: 2.5rem;

  @include breakpoint-below('large') {
    padding: 1em;
  }

  &-loader {
    margin: 1em 0;
    @include flex-container(column, center, center);
  }
}

.header-container {
  margin-bottom: 2rem;

  h1 {
    @include font-category('display-small');
    margin-bottom: 1rem;
  }

  @include breakpoint-below('small') {
    margin-bottom: 1rem;
  }

  p {
    @include font-category('body');
    color: $c-secondary-grey;
  }
}

.filters {
  margin-bottom: 1rem;
  width: 100%;

  .btn-container {
    @include flex-container(row, space-between, center);
    gap: 1rem;
  }
}

.filters-form {
  @include flex-container(row, flex-start, center);
  gap: 16px;
  width: 100%;
}

.filter-input {
  max-width: 300px;
}

.clear-filters {
  color: $c-information-blue;
  font-weight: 600;
  background: transparent;
  border: none;
  padding: 0;
  cursor: pointer;
  line-height: 1;
  // `.uc-form-element` has a 10px top margin - need to match for alignment
  margin-top: 10px;
}
.info {
  @include flex-container(row, center, center);
  font-weight: 500;
  font-size: 22px;
  margin: 3rem 1rem 0 1rem;
  text-align: center;
}

.session-container {
  background-color: white;
  border: 1px solid $c-border-grey;
  border-radius: 20px;
  overflow: hidden;
}

.spacing--grid {
  display: grid;
  text-align: center;

  &-3 {
    @include breakpoint-above('small') {
      grid-template-columns: 1fr 1fr 1fr;
    }
  }

  &-4 {
    @include breakpoint-above('small') {
      grid-template-columns: 1fr 1fr 1fr 1fr;
    }
  }
}

.session-list {
  padding: 0 2em;

  @include breakpoint-below('large') {
    padding-right: 1.5em;
  }

  &__headers {
    @include font-category('subheading');
    background-color: $c-background-blue;
    width: 100%;
    padding: 1em 2em;
  }

  &__partner-name {
    @include font-category('subheading');
    margin: 0.8em;
    @include breakpoint-below('large') {
      font-size: 14px;
    }

    &-container {
      @include flex-container(row, center, center);

      @include breakpoint-below('medium') {
        width: 100px;
      }
    }
  }

  &__session {
    @include flex-container(row, space-around, center);
    display: grid;

    &--grid-3 {
      @include breakpoint-above('tiny') {
        grid-template-columns: 1fr 1fr 1fr;
      }
    }
    &--grid-4 {
      @include breakpoint-above('tiny') {
        grid-template-columns: 1fr 1fr 1fr 1fr;
      }
    }
    padding: 1em 0;
  }

  &__subject-container {
    @include flex-container(row, center, center);
  }

  &__created-at {
    text-align: center;
    @include font-category('subheading');
    color: $c-secondary-grey;
    @include breakpoint-below('large') {
      font-size: 14px;
      margin: 0.7em;
    }
  }

  &__session-recap {
    @include flex-container(row, flex-end, center);
    gap: 12px;
  }
}

.subject {
  @include font-category('heading');
  @include breakpoint-below('large') {
    font-size: 16px;
  }

  &-icon {
    height: 50px;
    min-width: 50px;
    width: 50px;

    @include breakpoint-below('large') {
      min-width: initial;
      width: 30px;
    }
  }

  &-name-container {
    @include flex-container(column, center, flex-start);
    margin: 1.375em 0 1.375em 1em;
    width: 100px;

    @include breakpoint-below('large') {
      margin-left: 0.4em;
    }
  }

  &-time-tutored {
    @include font-category('helper-text');
    color: $c-secondary-grey;
  }
}

.border--thin {
  width: 100%;
  border-bottom: 2px solid $c-background-grey;
  margin: 0 auto;
}

.page-actions {
  @include flex-container(row, space-around);
  padding: 1em 0;

  @include breakpoint-above('large') {
    justify-content: flex-end;
  }
}

.page-actions-container {
  padding: 0 2em;
}

.page-numbers {
  display: flex;
  justify-content: flex-end;
  align-items: center;
}

.page-actions {
  &__stepper {
    display: flex;
    align-items: center;

    margin-right: 1em;
    color: $c-information-blue;

    & .caret path {
      fill: $c-information-blue;
    }

    &:hover {
      cursor: pointer;
    }

    @include breakpoint-above('medium') {
      margin-right: 2em;
    }

    &--disabled {
      margin-right: 1em;
      color: $c-disabled-grey;

      &:hover {
        cursor: default;
      }

      & .caret path {
        fill: $c-disabled-grey;
      }

      @include breakpoint-above('medium') {
        margin-right: 2em;
      }
    }
  }
}

.page-num {
  margin-right: 1em;
  @include breakpoint-above('medium') {
    margin-right: 2em;
  }
  &:hover {
    color: $c-information-blue;
    cursor: pointer;
  }

  &--active {
    color: $c-information-blue;

    &:hover {
      cursor: default;
    }
  }
}

.caret {
  &--previous {
    transform: rotate(90deg);
    margin-right: 0.4em;
  }

  &--next {
    transform: rotate(-90deg);
    margin-left: 0.4em;
  }
}

.mobile-container {
  padding: 0.5rem 0;
  margin: 0;
  background-color: white;
  border: 1px solid $c-border-grey;
  border-radius: 20px;
  min-width: 100%;

  .page-actions-container {
    padding: 0 1.5rem;
  }
}

.mobile-session-list {
  padding: 0;

  & > li {
    cursor: pointer;

    &:hover {
      background-color: lighten($c-information-blue, 50%);
    }
  }

  &__partner-name {
    font-weight: 500;
    font-size: 14px;
    margin: 0.4em;
    &-container {
      @include flex-container(row, center, center);
    }
  }

  &__session {
    @include flex-container(row, space-between, center);
    padding: 1em 1.5em;
  }

  &__subject-container {
    @include flex-container(row, initial, center);
  }

  &__created-at {
    color: $c-secondary-grey;
    font-size: 12px;
    font-weight: 400;
  }

  &__createdAt-container {
    @include flex-container(column, center, flex-end);
    margin-left: auto;
  }
}

.mobile-caret {
  width: 16px;
  height: 16px;
  margin-left: 0.75rem;
}

.mobile-subject {
  text-align: left;
  font-weight: 600;
  font-size: 16px;

  &-icon {
    height: 30px;
    width: 30px;
  }

  &-name-container {
    @include flex-container(column, center, flex-start);
    margin: 0 0 0 0.75rem;
  }

  &-time-tutored {
    color: $c-secondary-grey;
    font-size: 12px;
    font-weight: 400;
  }
}

.see-all-link {
  font-size: 18px;
}

.unread-dms-checkbox {
  margin-top: 10px;
}

.bell-icon {
  width: 20px;
  height: 20px;
  margin-right: 8px;
}
</style>
