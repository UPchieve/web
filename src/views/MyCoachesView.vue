<script lang="ts" setup>
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useDirectMessagesStore } from '@/stores/direct-messages'
import { useAppStore } from '@/stores/app'
import FavoritesFilterChip from '@/components/FavoritesFilterChip.vue'
import UnreadFilterChip from '@/components/UnreadFilterChip.vue'
import SortDropdown from '@/components/SortDropdown.vue'
import {
  DEFAULT_PERSON_SORT,
  PERSON_SORT_OPTIONS,
  sortPeople,
  parsePersonSortQuery,
  type PersonSort,
} from '@/utils/person-sort'
import NetworkService from '@/services/NetworkService'
import AnalyticsService from '@/services/AnalyticsService'
import LoggerService from '@/services/LoggerService'
import { EVENTS } from '@/consts'
import CaretIcon from '@/assets/caret.svg'
import CoachIcon from '@/assets/user_avatars/volunteer-icon.svg'
import StarIcon from '@/assets/icons/star_icon.svg'
import Loader from '@/components/Loader.vue'
import FavoritingToggle from '@/components/FavoritingToggle.vue'
import LargeButton from '@/components/LargeButton.vue'
import ActivityDot from '@/components/ActivityDot.vue'
import DirectMessagePanel from '@/components/DirectMessagePanel.vue'
import PersonCard, { type LastSession } from '@/components/PersonCard.vue'
import CoachInfoPopover from '@/components/CoachInfoPopover.vue'
import RequestCoachButton from '@/components/RequestCoachButton.vue'
import SharedCoachAvailability from '@/components/SharedCoachAvailability.vue'
import { useCoachStatuses } from '@/composables/useCoachStatuses'
import { minutesInMs } from '@/utils/time-utils'
import { hasSharedInfo } from '@/utils/volunteer-shared-stats'
import type { PastVolunteer } from '@/types/students'
import MessageIcon from '@/assets/message-circle.svg'
import { vTooltip } from 'maz-ui'

interface Coach extends Omit<PastVolunteer, 'lastSession'> {
  lastSession: LastSession | null
}

function toLastSession(volunteer: PastVolunteer): LastSession | null {
  const session = volunteer.lastSession
  if (!session) return null
  return {
    subject: session.subjectDisplayName,
    date: session.createdAt,
    durationMinutes: session.timeTutored / minutesInMs(1),
  }
}

const $route = useRoute()
const $router = useRouter()
const userStore = useUserStore()
const appStore = useAppStore()
const directMessages = useDirectMessagesStore()

const mobileMode = computed(() => appStore.mobileMode)
const isDirectMessagesEnabled = computed(
  () => useFeatureFlagsStore().isDirectMessagesEnabled
)
const unreadDirectMessageSenderIds = computed(
  () => directMessages.unreadDirectMessageSenderIds
)

function hasUnreadMessages(coach: Coach) {
  return unreadDirectMessageSenderIds.value.includes(coach.volunteerId)
}

function messageButtonLabel(coach: Coach) {
  return hasUnreadMessages(coach)
    ? `Message ${coach.firstName}, new message`
    : `Message ${coach.firstName}`
}

const isShowInfoOptInEnabled = computed(
  () => useFeatureFlagsStore().isShowInfoOptInEnabled
)

function canShowCoachInfo(coach: Coach) {
  return isShowInfoOptInEnabled.value && hasSharedInfo(coach.publicProfileStats)
}

const { statuses: coachStatuses } = useCoachStatuses()

function inSessionText(coach: Coach) {
  return `${coach.firstName} is in a session right now.`
}

const UNAVAILABLE_MESSAGE_TEXT = "You can't message this coach right now."
const UNAVAILABLE_REQUEST_TEXT =
  "You can't request a session with this coach right now."
const BANNED_MESSAGE_TEXT = "You can't send messages right now."
const BANNED_REQUEST_TEXT = "You can't request a session right now."

const isBanned = computed(() => userStore.banType === 'complete')

function messageDisabledText(coach: Coach) {
  if (isBanned.value) return BANNED_MESSAGE_TEXT
  if (coach.isUnavailable) return UNAVAILABLE_MESSAGE_TEXT
  return null
}

function requestDisabledText(coach: Coach) {
  if (isBanned.value) return BANNED_REQUEST_TEXT
  if (coach.isUnavailable) return UNAVAILABLE_REQUEST_TEXT
  if (coachStatuses.value[coach.volunteerId] === 'in-session')
    return inSessionText(coach)
  return null
}

const allCoaches = ref<Coach[]>([])
const filteredCoaches = ref<Coach[]>([])
const coaches = ref<Coach[]>([])
const filters = reactive({
  favoritesOnly: false,
  unreadOnly: false,
  sort: DEFAULT_PERSON_SORT as PersonSort,
})
const page = ref(1)
const isLastPage = ref(false)
const isFetchingCoaches = ref(false)
const error = ref('')
const pageBeforeFavoritesFilter = ref<number | null>(null)
const coachLimitPerPage = 5
const loggedAvailabilityCoachIds = new Set<string>()

const isFirstPage = computed(() => page.value === 1)
const total = computed(() => filteredCoaches.value.length)

const isUnreadFilterActive = computed(
  () => isDirectMessagesEnabled.value && filters.unreadOnly
)

function passesFavoritesFilter(coach: Coach) {
  return !filters.favoritesOnly || coach.isFavorite
}

function passesUnreadFilter(coach: Coach) {
  return !isUnreadFilterActive.value || hasUnreadMessages(coach)
}

// Counted within Favorites so it matches what turning the toggle on shows
const unreadCount = computed(
  () =>
    allCoaches.value.filter(passesFavoritesFilter).filter(hasUnreadMessages)
      .length
)

function setCurrentPageFromQuery(query: typeof $route.query) {
  page.value = parseInt(query.page as string) || 1
  filters.favoritesOnly = query.favoritesOnly === 'true'
  filters.unreadOnly = query.unreadOnly === 'true'
  filters.sort = parsePersonSortQuery(query.sort)
}

async function fetchCoaches() {
  isFetchingCoaches.value = true
  try {
    const { pastVolunteers } = await NetworkService.getPastVolunteers()
    allCoaches.value = pastVolunteers.map((volunteer) => ({
      ...volunteer,
      lastSession: toLastSession(volunteer),
    }))

    applyFilter()
    paginate()
  } catch (err) {
    LoggerService.noticeError(err)
    error.value = 'We were unable to load your coaches. Please try again later.'
  } finally {
    isFetchingCoaches.value = false
  }
}

function applyFilter() {
  filteredCoaches.value = allCoaches.value
    .filter(
      (coach) => passesFavoritesFilter(coach) && passesUnreadFilter(coach)
    )
    .sort(sortPeople(filters.sort))
}

function paginate() {
  const maxPage = Math.max(
    1,
    Math.ceil(filteredCoaches.value.length / coachLimitPerPage)
  )
  if (page.value > maxPage) {
    page.value = maxPage
    if (parseInt($route.query.page as string) !== page.value) {
      $router
        .replace({ query: { ...$route.query, page: page.value } })
        .catch(() => {})
    }
  }

  const start = (page.value - 1) * coachLimitPerPage
  const end = page.value * coachLimitPerPage

  isLastPage.value = end >= filteredCoaches.value.length
  coaches.value = filteredCoaches.value.slice(start, end)
  trackSharedAvailability(coaches.value)
}

function trackSharedAvailability(displayedCoaches: Coach[]) {
  const now = Date.now()
  const volunteerIds: string[] = []

  for (const { volunteerId, availability } of displayedCoaches) {
    if (loggedAvailabilityCoachIds.has(volunteerId)) {
      continue
    }
    // Only count coaches whose hours the student can still see
    if (availability?.windows.some(({ end }) => Date.parse(end) > now)) {
      loggedAvailabilityCoachIds.add(volunteerId)
      volunteerIds.push(volunteerId)
    }
  }

  if (volunteerIds.length) {
    AnalyticsService.captureEvent(
      EVENTS.STUDENT_MY_COACHES_LIST_HAD_SHARED_AVAILABILITY,
      { volunteerIds }
    )
  }
}

//Create a new browser history entry and use as the source of truth for navigating
//using the back button. Steps back through pages and whenever the filter is updated
//instead of going back to the previous view.
function navigateTo(query: {
  page?: number
  favoritesOnly?: boolean
  unreadOnly?: boolean
  sort?: PersonSort
}) {
  const unreadOnly = query.unreadOnly ?? filters.unreadOnly
  const sort = query.sort ?? filters.sort
  $router
    .push({
      query: {
        page: query.page ?? page.value,
        favoritesOnly: String(query.favoritesOnly ?? filters.favoritesOnly),
        ...(unreadOnly ? { unreadOnly: 'true' } : {}),
        ...(sort !== DEFAULT_PERSON_SORT ? { sort } : {}),
      },
    })
    .catch(() => {})
}

function goToNextPage() {
  if (isLastPage.value) return
  navigateTo({ page: page.value + 1 })
}

function goToPreviousPage() {
  if (isFirstPage.value) return
  navigateTo({ page: page.value - 1 })
}

function toggleFavoritesFilter({ value }: { value: boolean }) {
  if (value) {
    // remember where we were so turning the filter back off can
    // restore it and not go back to page 1
    pageBeforeFavoritesFilter.value = page.value
  }

  const newPage = value ? 1 : pageBeforeFavoritesFilter.value || 1
  if (!value) pageBeforeFavoritesFilter.value = null

  navigateTo({ page: newPage, favoritesOnly: value })
}

function toggleUnreadFilter({ value }: { value: boolean }) {
  navigateTo({ page: 1, unreadOnly: value })
}

function setSort(value: PersonSort) {
  navigateTo({ page: 1, sort: value })
}

function clearFilters() {
  pageBeforeFavoritesFilter.value = null
  navigateTo({ page: 1, favoritesOnly: false, unreadOnly: false })
}

function handleFavoriteChange(volunteerId: string, isFavorite: boolean) {
  allCoaches.value = allCoaches.value.map((coach) => ({
    ...coach,
    isFavorite:
      coach.volunteerId === volunteerId ? isFavorite : coach.isFavorite,
  }))
  applyFilter()
  paginate()
}

// Track by id so favoriting from either the card or the panel stays in sync
const activeConversationId = ref<string | null>(null)
const activeConversation = computed(
  () =>
    allCoaches.value.find(
      (coach) => coach.volunteerId === activeConversationId.value
    ) ?? null
)

function openConversation(coach: Coach) {
  if (messageDisabledText(coach)) return
  activeConversationId.value = coach.volunteerId
}

function closeConversation() {
  activeConversationId.value = null
}

// Watch the URL as the source of truth for the current page
// so the back button goes back on step instead of to the previous view
watch(
  () => $route.query,
  (query) => {
    setCurrentPageFromQuery(query)
    applyFilter()
    paginate()
  }
)

watch(unreadDirectMessageSenderIds, () => {
  applyFilter()
  paginate()
})

onMounted(async () => {
  setCurrentPageFromQuery($route.query)
  await fetchCoaches()
})
</script>

<template>
  <div class="container">
    <section class="header">
      <h1 class="title">My Coaches</h1>
      <div class="header__row">
        <p class="subtitle">
          Coaches you've worked with before. You can favorite up to 20.
        </p>
        <div class="filters" data-testid="coach-filters">
          <UnreadFilterChip
            v-if="isDirectMessagesEnabled"
            :value="filters.unreadOnly"
            :count="unreadCount"
            @change="toggleUnreadFilter"
          />
          <FavoritesFilterChip
            :value="filters.favoritesOnly"
            @change="toggleFavoritesFilter"
          />
          <SortDropdown
            :model-value="filters.sort"
            :options="PERSON_SORT_OPTIONS"
            aria-label="Sort coaches"
            @update:model-value="setSort"
          />
        </div>
      </div>
    </section>
    <section class="favorite-coaches">
      <div v-if="error" class="info">
        {{ error }}
      </div>
      <loader
        v-else-if="isFetchingCoaches"
        message="Retrieving your coaches"
        class="coaches-loader"
      />
      <template v-else-if="total > 0">
        <PersonCard
          v-for="coach in coaches"
          :key="coach.volunteerId"
          class="coach-card"
          type="coach"
          :name="coach.firstName"
          :last-session="coach.lastSession"
          :status="coachStatuses[coach.volunteerId]"
          :name-clickable="
            isDirectMessagesEnabled && !messageDisabledText(coach)
          "
          @name-click="openConversation(coach)"
        >
          <template v-if="canShowCoachInfo(coach)" #name-popover>
            <CoachInfoPopover
              :name="coach.firstName"
              :info="coach.publicProfileStats"
              :subject="coach.lastSession?.subject"
              :status="coachStatuses[coach.volunteerId]"
              :isFavorite="coach.isFavorite"
            />
          </template>
          <template #avatar-badge>
            <FavoritingToggle
              variant="badge"
              :initialIsFavorite="coach.isFavorite"
              :volunteerName="coach.firstName"
              :volunteerId="coach.volunteerId"
              @change-favorited="handleFavoriteChange"
            />
          </template>
          <template v-if="coach.availability" #availability>
            <SharedCoachAvailability
              :volunteer-id="coach.volunteerId"
              :availability="coach.availability"
            />
          </template>
          <template
            v-if="isDirectMessagesEnabled || coach.subjects?.length"
            #actions
          >
            <span
              v-if="isDirectMessagesEnabled && messageDisabledText(coach)"
              class="message-button-tooltip"
              data-testid="message-button-tooltip"
              v-tooltip="{
                text: messageDisabledText(coach) ?? '',
                color: 'black',
                position: 'top',
              }"
            >
              <LargeButton
                class="message-button"
                data-testid="message-button"
                :aria-label="messageDisabledText(coach) ?? undefined"
                :disabled="true"
                :show-arrow="false"
                variant="outlined"
              >
                <span class="message-button__icon">
                  <MessageIcon aria-hidden="true" />
                  <ActivityDot
                    v-if="hasUnreadMessages(coach)"
                    class="message-button__unread-dot"
                    data-testid="unread-message-dot"
                    aria-hidden="true"
                  />
                </span>
              </LargeButton>
            </span>
            <LargeButton
              v-else-if="isDirectMessagesEnabled"
              class="message-button"
              data-testid="message-button"
              :aria-label="messageButtonLabel(coach)"
              @click="openConversation(coach)"
              :show-arrow="false"
              variant="outlined"
            >
              <span class="message-button__icon">
                <MessageIcon aria-hidden="true" />
                <ActivityDot
                  v-if="hasUnreadMessages(coach)"
                  class="message-button__unread-dot"
                  data-testid="unread-message-dot"
                  aria-hidden="true"
                />
              </span>
            </LargeButton>
            <span
              v-if="coach.subjects?.length && requestDisabledText(coach)"
              class="request-coach-button-tooltip"
              data-testid="request-coach-button-tooltip"
              v-tooltip="{
                text: requestDisabledText(coach) ?? '',
                color: 'black',
                position: 'top',
              }"
            >
              <RequestCoachButton
                class="request-coach-button"
                data-testid="request-coach-button"
                :volunteerId="coach.volunteerId"
                :volunteerName="coach.firstName"
                :subjects="coach.subjects"
                :disabled="true"
                sourceView="my-coaches"
                backText="My Coaches"
                >Request session</RequestCoachButton
              >
            </span>
            <RequestCoachButton
              v-else-if="coach.subjects?.length"
              class="request-coach-button"
              data-testid="request-coach-button"
              :volunteerId="coach.volunteerId"
              :volunteerName="coach.firstName"
              :subjects="coach.subjects"
              :variant="
                coachStatuses[coach.volunteerId] === 'offline'
                  ? 'outlined'
                  : 'primary-blue'
              "
              :isVolunteerOffline="
                coachStatuses[coach.volunteerId] === 'offline'
              "
              sourceView="my-coaches"
              backText="My Coaches"
              >Request session</RequestCoachButton
            >
          </template>
        </PersonCard>
      </template>
      <div v-else class="coach-list">
        <div
          v-if="isUnreadFilterActive && allCoaches.length > 0"
          class="favorite-coaches__no-coaches"
          data-testid="no-matching-coaches"
        >
          <coach-icon class="coach-icon" />
          <h2 class="secondary-header">No coaches match these filters.</h2>
          <button
            type="button"
            class="clear-filters-button"
            data-testid="clear-filters-button"
            @click="clearFilters"
          >
            Clear filters
          </button>
        </div>
        <div
          v-else-if="filters.favoritesOnly"
          class="favorite-coaches__no-coaches"
        >
          <star-icon class="star-icon" />
          <h2 class="secondary-header">You can now favorite a coach!</h2>
          <p class="favorite-coaches__no-coaches-description">
            Favoriting a coach will increase your chances of matching with them
            in the future. To favorite a coach you really like, fill out the
            form after your tutoring session.
          </p>
        </div>
        <div v-else class="favorite-coaches__no-coaches">
          <coach-icon class="coach-icon" />
          <h2 class="secondary-header">You haven't had any coaches yet!</h2>
          <p class="favorite-coaches__no-coaches-description">
            Once you've had a tutoring session, your coaches will show up here.
          </p>
        </div>
      </div>
    </section>
    <div class="page-actions" v-if="total > 0">
      <button
        type="button"
        @click="goToPreviousPage"
        :class="{ 'page-actions__stepper--disabled': isFirstPage }"
        class="page-actions__stepper"
        :disabled="isFirstPage"
      >
        <caret-icon class="caret caret--previous" /><span v-if="!mobileMode"
          >Previous</span
        >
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
        <span v-if="!mobileMode">Next</span
        ><caret-icon class="caret caret--next" />
      </button>
    </div>
    <DirectMessagePanel
      v-if="activeConversation"
      :partner-id="activeConversation.volunteerId"
      :partner-name="activeConversation.firstName"
      partner-type="coach"
      :status="coachStatuses[activeConversation.volunteerId]"
      @close="closeConversation"
    >
      <template #avatar-badge>
        <FavoritingToggle
          variant="badge"
          :initialIsFavorite="activeConversation.isFavorite"
          :volunteerName="activeConversation.firstName"
          :volunteerId="activeConversation.volunteerId"
          @change-favorited="handleFavoriteChange"
        />
      </template>
      <template v-if="activeConversation.subjects?.length" #actions>
        <span
          v-if="requestDisabledText(activeConversation)"
          class="dm-request-button-tooltip"
          data-testid="dm-request-coach-button-tooltip"
          v-tooltip="{
            text: requestDisabledText(activeConversation) ?? '',
            color: 'black',
            position: 'bottom',
          }"
        >
          <RequestCoachButton
            class="request-coach-button dm-request-button"
            data-testid="dm-request-coach-button"
            :volunteerId="activeConversation.volunteerId"
            :volunteerName="activeConversation.firstName"
            :subjects="activeConversation.subjects"
            :disabled="true"
            sourceView="my-coaches-dm"
            backText="My Coaches"
            >Request session</RequestCoachButton
          >
        </span>
        <RequestCoachButton
          v-else
          class="request-coach-button dm-request-button"
          data-testid="dm-request-coach-button"
          :volunteerId="activeConversation.volunteerId"
          :volunteerName="activeConversation.firstName"
          :subjects="activeConversation.subjects"
          :isVolunteerOffline="
            coachStatuses[activeConversation.volunteerId] === 'offline'
          "
          sourceView="my-coaches-dm"
          backText="My Coaches"
          >Request session</RequestCoachButton
        >
      </template>
    </DirectMessagePanel>
  </div>
</template>

<style lang="scss" scoped>
.header {
  text-align: left;
  margin-bottom: 1.5em;

  &__row {
    @include flex-container(column, center, center);
    gap: 1em;

    @include breakpoint-above('large') {
      @include flex-container(row, space-between, center);
    }
  }
}

.secondary-header {
  font-size: 1.4rem;
}

.title {
  @include font-category('display-small');
  margin-bottom: 0.5em;
}

.subtitle {
  @include font-category('body');
  color: $c-secondary-grey;
  margin-bottom: 0;
}

.container {
  padding: 1em;
  margin: 2em;

  @include breakpoint-above('large') {
    padding: 2.5em;
  }
}

.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

.clear-filters-button {
  margin-top: 1em;
  padding: 0;
  border: none;
  background: transparent;
  color: $c-information-blue;
  font: inherit;
  cursor: pointer;
}

.info {
  @include flex-container(row, center, center);
  font-weight: 500;
  font-size: 22px;
  margin: 3rem 1rem 0 1rem;
  text-align: center;
}

.coaches-loader {
  margin: 3rem 0;
  @include flex-container(column, center, center);
}

.coach-list {
  min-height: 600px;
  padding: 0 2em;
}

.favorite-coaches {
  &__no-coaches {
    @include flex-container(column, normal, center);
    margin: 4em 2em 2em;
    min-height: 60vh;
  }

  &__no-coaches-description {
    text-align: center;
  }
}

.page-actions {
  @include flex-container(row, space-around);
  padding: 1em 0;

  @include breakpoint-above('large') {
    justify-content: flex-end;
  }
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
    background: transparent;
    border: none;
    padding: 0;
    font: inherit;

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

.coach-icon {
  height: 40px;
  width: 40px;

  @include breakpoint-above('medium') {
    margin-right: 1em;
  }
}

.star-icon {
  width: 40px;
  height: 40px;
  margin: 1em 0;

  & path {
    stroke: $c-secondary-grey;
  }
}

.coach-card {
  margin: 4px 0;
}

.request-coach-button :deep(.ButtonTemplate) {
  height: 40px;
  padding-top: 0;
  padding-bottom: 0;
}

.request-coach-button :deep(.LargeButton-outlined) {
  border-width: 2px;
}

.message-button-tooltip {
  display: inline-flex;
  font-size: 12px;
}

.request-coach-button-tooltip {
  display: inline-flex;
  font-size: 12px;
}

.request-coach-button :deep(.ButtonTemplate:disabled) {
  border: 2px solid $c-border-grey;
  cursor: not-allowed;
}

.dm-request-button-tooltip {
  display: block;
}

.dm-request-button :deep(.ButtonTemplate) {
  width: 100%;
  height: 48px;
}

.message-button {
  border-width: 2px;
  border-radius: 24px;
  height: 40px;

  :deep(.ButtonTemplate-content) {
    overflow: visible;
  }

  &__icon {
    position: relative;
    display: inline-flex;
    width: 20px;
    height: 20px;
  }

  &__unread-dot {
    position: absolute;
    right: -4px;
    width: 14px;
    height: 14px;
    background-color: $c-warning-orange;
    border: 1.5px solid $upchieve-white;
  }
}
</style>
