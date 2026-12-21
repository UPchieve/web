<script setup lang="ts">
import CheckmarkIcon from '@/assets/check-circled.svg'
import InformationIcon from '@/assets/information.svg'
import PencilIcon from '@/assets/pencil.svg'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useSubjectsStore } from '@/stores/subjects'
import { EVENTS } from '@/consts'
import TaskCard from './TaskCard.vue'
import AnalyticsService from '@/services/AnalyticsService'
import { computed, ref, watch } from 'vue'
import NetworkService from '@/services/NetworkService.js'
import config from '@/config'
import { useUserStore } from '@/stores/user'
import { useAppStore } from '@/stores/app'
import { hoursToHoursAndMinutes } from '@/utils/time-utils'
import { flow, reduce, get, isBoolean } from 'lodash-es'
import Loader from '@/components/Loader.vue'
import HyperlinkButton from '@/components/HyperlinkButton.vue'

interface ImpactStats {
  numHoursSelected: string | number
  totalQuizzesPassed: string
  numRequestsFilled: number
  numHoursTutored: string | { hours: number; minutes: number }
  timeTutoredThisWeek: string | { hours: number; minutes: number }
  numElapsedAvailabilityHours: string
  totalStudentsHelped: string
  numReferralHours: string | { hours: number; minutes: number }
  numReferredVolunteers: number
}

// (1) Hours selected
const userHasSchedule = flow([get, isBoolean])

const userStore = useUserStore()
const subjectsStore = useSubjectsStore()

const isLoadingImpactSummary = ref(true)
const lastUpdated = ref('')
const user = computed(() => userStore.user)
const isCustomVolunteerPartner = computed(() => {
  return config.customVolunteerPartnerOrgs.some(
    (org: string) => org === user.value.volunteerPartnerOrg
  )
})

const hourTrackingGuide = computed(() => {
  if (isCustomVolunteerPartner.value)
    return 'https://cdn.upchieve.org/docs/Verizon-Volunteer-Hour-Tracking-Resource.pdf'
  return 'https://cdn.upchieve.org/docs/volunteer-hour-tracking-guide.pdf'
})

const isVerifyHoursButtonEnabled = computed(
  () => useFeatureFlagsStore().isVerifyHoursButtonEnabled
)

const allSubjectNames = computed(() => subjectsStore.allSubtopicNames)

const impactStats = computed<ImpactStats>(() => {
  if (isCustomVolunteerPartner.value) {
    return getCustomImpactStats({
      availability: user.value.availability,
      totalVolunteerHours: user.value.totalVolunteerHours,
      pastSessions: user.value.pastSessionsByRole.asVolunteer,
      totalQuizzesPassed: user.value.totalQuizzesPassed,
    }) as unknown as ImpactStats
  }

  return getImpactStats({
    availability: user.value.availability,
    pastSessions: user.value.pastSessionsByRole.asVolunteer,
    hoursTutored: user.value.hoursTutored,
    hoursTutoredThisWeek: user.value.hoursTutoredThisWeek,
    elapsedAvailability: user.value.elapsedAvailability,
    totalQuizzesPassed: user.value.totalQuizzesPassed,
    totalStudentsHelped: user.value.uniqueStudentsHelpedCount,
    numReferredVolunteers: user.value.numReferredVolunteers,
  })
})
function getImpactStats({
  availability,
  pastSessions,
  hoursTutored,
  hoursTutoredThisWeek,
  totalQuizzesPassed,
  elapsedAvailability,
  totalStudentsHelped,
  numReferredVolunteers,
}: {
  availability: string
  pastSessions: string
  hoursTutored: string
  hoursTutoredThisWeek: string
  totalQuizzesPassed: string
  elapsedAvailability: string
  totalStudentsHelped: string
  numReferredVolunteers: number
}) {
  let numHoursSelected: string | number = 0

  if (userHasSchedule(availability, 'Thursday.5p')) {
    numHoursSelected = reduce(
      availability,
      (weeklyHourCount, dayHours) => {
        // Tally up num hours for each day
        const hoursSelectedForDay = reduce(
          dayHours,
          (dailyHourCount, hourVal) => {
            // Add 1 if hour val is true
            return dailyHourCount + (hourVal ? 1 : 0)
          },
          0
        )

        return weeklyHourCount + hoursSelectedForDay
      },
      0
    )
  }

  // (3) Requests filled
  const numRequestsFilled = get(pastSessions, 'length', 0)

  const formatFn = ({ hours, minutes }: { hours: number; minutes: number }) =>
    `${hours}h ${minutes}m`

  // (4) Hours tutored
  const numHoursTutored = hoursToHoursAndMinutes(
    Number(hoursTutored ?? 0),
    formatFn
  )

  // (5) Hours tutored this week
  const timeTutoredThisWeek = hoursToHoursAndMinutes(
    hoursTutoredThisWeek ? Number(hoursTutoredThisWeek) : 0,
    formatFn
  )

  // (6) Elapsed availability
  const numElapsedAvailabilityHours = `${elapsedAvailability} h`

  const numReferralHours = hoursToHoursAndMinutes(
    (numReferredVolunteers * 12) / 60,
    formatFn
  )

  numHoursSelected = `${numHoursSelected} h`

  return {
    numHoursSelected,
    totalQuizzesPassed,
    numRequestsFilled,
    numHoursTutored,
    timeTutoredThisWeek,
    numElapsedAvailabilityHours,
    totalStudentsHelped,
    numReferralHours,
    numReferredVolunteers,
  }
}
function getCustomImpactStats({
  availability,
  totalVolunteerHours,
  pastSessions,
  totalQuizzesPassed,
}: {
  availability: string
  totalVolunteerHours: string
  pastSessions: string
  totalQuizzesPassed: string
}) {
  let numHoursSelected = 0

  if (userHasSchedule(user, 'availability.Thursday.5p')) {
    numHoursSelected = reduce(
      availability,
      (weeklyHourCount, dayHours) => {
        // Tally up num hours for each day
        const hoursSelectedForDay = reduce(
          dayHours,
          (dailyHourCount, hourVal) => {
            // Add 1 if hour val is true
            return dailyHourCount + (hourVal ? 1 : 0)
          },
          0
        )

        return weeklyHourCount + hoursSelectedForDay
      },
      0
    )
  }

  // (3) Requests filled
  const numRequestsFilled = get(pastSessions, 'length', '--')

  // (4) Hours volunteered
  const numHoursVolunteered = Number(totalVolunteerHours) || '--'

  return [
    {
      label: 'Hours of availability selected',
      value: `${numHoursSelected} hours selected`,
    },
    {
      label: 'Number of quizzes passed',
      value: `${totalQuizzesPassed} quizzes passed`,
    },
    {
      label: 'Number of requests filled',
      value: `${numRequestsFilled} requests filled`,
    },
    {
      label: 'Total hours of volunteering completed',
      value: `${numHoursVolunteered} hours volunteered`,
    },
  ]
}

async function getLastUpdated() {
  const res = await NetworkService.getVolunteerLastUpdated()
  const lastUpdated = res.lastUpdated
  return `Last updated on ${lastUpdated}`
}

const mobileMode = computed(() => useAppStore().mobileMode)

function trackVerifyHoursClick() {
  AnalyticsService.captureEvent(EVENTS.VERIFY_HOURS_BUTTON_CLICKED)
}

async function initImpactSummary() {
  try {
    if (isCustomVolunteerPartner.value) {
      lastUpdated.value = await getLastUpdated()
    }
    if (isVerifyHoursButtonEnabled.value) {
      AnalyticsService.captureEvent(EVENTS.VERIFY_HOURS_BUTTON_SEEN)
    }
  } finally {
    isLoadingImpactSummary.value = false
  }
}

watch(
  () => allSubjectNames.value,
  (currValue, prevValue) => {
    const isNowLoaded = currValue.length && !prevValue?.length
    if (isNowLoaded) initImpactSummary()
  },
  {
    immediate: true,
    deep: true,
  }
)
</script>
<template>
  <TaskCard title="Your Impact Summary" class="parent-card-container">
    <template v-slot:content>
      <loader v-if="isLoadingImpactSummary" class="loader--center" />
      <div class="sections">
        <div
          title="Coaching Activity"
          class="section section--coaching-activity"
        >
          <div class="section--heading">
            <div class="section--title">Coaching Activity</div>
            <div>
              <HyperlinkButton
                bold
                :showArrow="false"
                class="hyperlink-button"
                routeTo="https://forms.gle/ocSvom8GcdudzuBJA"
                @click="trackVerifyHoursClick"
              >
                <CheckmarkIcon class="control-icon" />
                Verify hours
              </HyperlinkButton>
            </div>
          </div>
          <!--          @TODO: Hours this week stat actually has different styling and an <hr> underneath it, change later.-->
          <div class="stat">
            <div class="hours-this-week">
              <div class="hours-this-week-stat-label">
                <span>Hours this week</span>
                <InformationIcon
                  v-if="!mobileMode"
                  v-tooltip="{
                    text: 'Monday to Sunday UTC time',
                    color: 'black',
                    position: 'bottom',
                  }"
                />
              </div>
              <div class="hours-this-week-stat-value">
                {{ impactStats.timeTutoredThisWeek }}
              </div>
            </div>
          </div>
          <div class="stat">
            <div>Hours all time</div>
            <div class="stat--value">{{ impactStats.numHoursTutored }}</div>
          </div>
          <div class="stat">
            <div>Requests filled</div>
            <div class="stat--value">{{ impactStats.numRequestsFilled }}</div>
          </div>
        </div>
        <div title="Community Impact" class="section section--community-impact">
          <div class="section--heading">
            <span class="section--title">Community Impact</span>
          </div>
          <div class="stat">
            <div>Students helped</div>
            <div class="stat--value">
              {{ impactStats.totalStudentsHelped }}
            </div>
          </div>
          <div class="stat">
            <div>Referred</div>
            <div class="stat--value">
              {{ impactStats.numReferredVolunteers }}
            </div>
          </div>
          <div class="stat">
            <div>Referral hours</div>
            <div class="stat--value">{{ impactStats.numReferralHours }}</div>
          </div>
        </div>
        <div title="Availability" class="section section--availability">
          <div class="section--heading">
            <div class="section--title">Availability</div>
            <div>
              <HyperlinkButton
                bold
                :showArrow="false"
                class="hyperlink-button"
                routeTo="/calendar"
              >
                <PencilIcon class="control-icon" />
                Edit
              </HyperlinkButton>
            </div>
          </div>
          <div class="stat">
            <div>Subjects unlocked</div>
            <div class="stat--value">
              {{ impactStats.totalQuizzesPassed }}
            </div>
          </div>
          <div class="stat">
            <div>Hours selected</div>
            <div class="stat--value">{{ impactStats.numHoursSelected }}</div>
          </div>
          <div class="stat">
            <div>Hours elapsed</div>
            <div class="stat--value">
              {{ impactStats.numElapsedAvailabilityHours }}
            </div>
          </div>
        </div>
        <HyperlinkButton
          class="hyperlink-button"
          bold
          :showArrow="false"
          :routeTo="hourTrackingGuide"
          rel="noopener noreferrer"
          >How to track your volunteer hours</HyperlinkButton
        >
      </div>
    </template>
  </TaskCard>
</template>

<style lang="scss" scoped>
.loader--center {
  text-align: center;
}

.parent-card-container {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 22px 32px;
  background-color: transparent;

  @include breakpoint-below('medium') {
    padding: 22px 8px;
  }

  :deep(.heading-container) {
    width: 100%;
    padding: 0;
  }

  :deep(.header) {
    text-align: left;
    align-items: start;
    justify-content: flex-start;
  }

  @include breakpoint-below('small') {
    :deep(.header) {
      text-align: center;
      justify-content: center;
    }
  }
}

.control-icon {
  width: 14px;
  height: 14px;
  :deep(circle) {
    stroke: $c-information-blue;
  }
  :deep(path) {
    stroke: $c-information-blue;
  }
}

.sections {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.section {
  background-color: white;
  border-top: 10px solid $c-border-grey;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  gap: 6px;
  padding: 10px 12px 12px;
  border-radius: 12px;
  box-shadow: 0 1px 3px #16173a1a;
  min-width: 0;

  &--heading {
    display: flex;
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
  }

  &--community-impact {
    border-top-color: $c-sat;
  }
  &--coaching-activity {
    border-top-color: $c-accent;
  }
  &--availability {
    border-top-color: $c-college;
  }

  &--title {
    @include font-category('subheading');
  }
}

.stat {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  @include font-category('helper-text');

  &--value {
    font-weight: $font-weight-medium;
  }
}

.hyperlink-button {
  color: $c-information-blue;
  align-self: start;
  padding: 0;
}

.hours-this-week {
  display: flex;
  flex-direction: column;

  .hours-this-week-stat-label {
    display: flex;
    flex-direction: row;
    gap: 8px;
    align-items: center;
    font-weight: $font-weight-medium;
  }

  .hours-this-week-stat-value {
    @include font-category('display-small');
  }
}
</style>
