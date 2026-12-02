<template>
  <div class="admin-reports">
    <div class="filter-panel">
      <div class="col">
        <div class="filter-panel__row">
          <FormDateInput
            name="joined-after"
            label="Joined after"
            v-model="joinedAfter"
            placeholder="mm/dd/yyyy"
          />
          <FormDateInput
            name="joined-before"
            label="Joined before"
            v-model="joinedBefore"
            placeholder="mm/dd/yyyy"
          />
        </div>
      </div>

      <div class="col">
        <div class="filter-panel__row">
          <FormDateInput
            name="session-range-from"
            label="Session From"
            v-model="sessionRangeFrom"
            placeholder="mm/dd/yyyy"
          />
          <FormDateInput
            name="session-range-to"
            label="Session to"
            v-model="sessionRangeTo"
            placeholder="mm/dd/yyyy"
          />
        </div>
      </div>

      <div class="col">
        <div>
          <FormSelect
            name="student-partner-org"
            class="filter-panel__partner-select"
            :options="studentPartnerOrgs"
            label="Student partner org"
            v-model="studentPartnerOrg"
            option-text-field="name"
          />
        </div>
        <div class="col" v-if="studentPartnerOrg?.sites">
          <FormSelect
            name="partner-sites"
            label="Partner Site"
            class="filter-panel__partner-select"
            :options="partnerSites"
            v-model="studentPartnerSite"
          />
        </div>
      </div>
      <div class="col">
        <div>
          <FormSelect
            name="sponsor-org"
            class="filter-panel__partner-select"
            option-text-field="name"
            :options="sponsorOrgs"
            label="Sponsor org"
            v-model="sponsorOrg"
          />
        </div>
      </div>
      <div class="col">
        <div>
          <label for="high-school" class="col">
            High school
            <school-list
              class="filter-panel__high-school-list"
              :setHighSchool="setHighSchool"
              placeholder="Search for a school"
            />
          </label>
        </div>
      </div>
    </div>

    <p class="error" data-testid="report-error">{{ error }}</p>
    <Loader v-if="isGeneratingReport" />

    <button
      type="button"
      class="report-btn"
      data-testid="session-report-button"
      @click="generateSessionReport"
      :disabled="isGeneratingReport"
    >
      Generate Session Report
    </button>
    <button
      type="button"
      class="report-btn"
      data-testid="usage-report-button"
      @click="generateUsageReport"
      :disabled="isGeneratingReport"
    >
      Generate Usage Report
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { isAxiosError } from 'axios'
import NetworkService from '@/services/NetworkService'
import SchoolList from '@/components/SchoolList.vue'
import Loader from '@/components/Loader.vue'
import { dayjs } from '@/utils/time-utils'
import exportToCsv from '@/utils/export-to-csv'
import FormDateInput from '@/components/FormInputs/FormDateInput.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import type { SchoolPublic } from '@/contracts/eligibility'
import type {
  SponsorOrgPublic,
  StudentPartnerOrgPublic,
} from '@/contracts/partner-orgs'

const joinedBefore = ref('')
const joinedAfter = ref('')
const sessionRangeFrom = ref('')
const sessionRangeTo = ref('')
const highSchool = ref<SchoolPublic | null>(null)
const studentPartnerOrg = ref<Partial<StudentPartnerOrgPublic> | null>({})
const studentPartnerSite = ref('')
const error = ref('')
const isGeneratingReport = ref(false)
const studentPartnerOrgs = ref<StudentPartnerOrgPublic[]>([])
const sponsorOrgs = ref<SponsorOrgPublic[]>([])
const sponsorOrg = ref<SponsorOrgPublic | ''>('')

onMounted(async () => {
  const [partnerOrgResponse, sponsorOrgResponse] = await Promise.all([
    await NetworkService.adminGetStudentPartners(),
    await NetworkService.adminGetSponsorOrgs(),
  ])

  studentPartnerOrgs.value = partnerOrgResponse.data.partnerOrgs
  sponsorOrgs.value = sponsorOrgResponse.data.sponsorOrgs
})

const todaysDate = computed(() => dayjs().format('MMMM_D'))

const isValidPartnerSite = computed(() =>
  Boolean(studentPartnerOrg.value?.sites?.includes(studentPartnerSite.value))
)

const fileTitle = computed(() => {
  let title = ''
  if (highSchool.value?.name) title = highSchool.value.name
  if (studentPartnerOrg.value?.name) title = studentPartnerOrg.value?.name
  if (sponsorOrg.value && sponsorOrg.value.name) title = sponsorOrg.value.name
  if (isValidPartnerSite.value) title = studentPartnerSite.value

  return title
})

const partnerSites = computed(() => {
  if (studentPartnerOrg.value?.sites)
    return ['All sites', ...studentPartnerOrg.value.sites]
  return []
})

function setHighSchool(school: SchoolPublic | Event | undefined) {
  highSchool.value = school && 'id' in school ? school : null
}

function formatDate(date: string) {
  return dayjs(date).utc().startOf('day').format('MM-DD-YYYY')
}

function isValidDateFormat(date: string) {
  return dayjs(date, 'MM-DD-YYYY', undefined, true).isValid()
}

function getQuery() {
  return {
    joinedBefore: formatDate(joinedBefore.value),
    joinedAfter: formatDate(joinedAfter.value),
    sessionRangeFrom: formatDate(sessionRangeFrom.value),
    sessionRangeTo: formatDate(sessionRangeTo.value),
    highSchoolId: highSchool.value?.id ? highSchool.value.id : '',
    studentPartnerOrg: studentPartnerOrg.value?.key
      ? studentPartnerOrg.value?.key
      : '',
    studentPartnerSite: isValidPartnerSite.value
      ? studentPartnerSite.value
      : '',
    sponsorOrg:
      sponsorOrg.value && sponsorOrg.value.key ? sponsorOrg.value.key : '',
  }
}

function validSessionDateRanges(query: ReturnType<typeof getQuery>) {
  if (!isValidDateFormat(query.sessionRangeFrom))
    throw new Error('Please enter a date for "Session from"')
  if (!isValidDateFormat(query.sessionRangeTo))
    throw new Error('Please enter a date for "Session to"')
}

function validJoinedDateRanges(query: ReturnType<typeof getQuery>) {
  if (!isValidDateFormat(query.joinedAfter))
    throw new Error('Please enter a date for "Joined after"')
  if (!isValidDateFormat(query.joinedBefore))
    throw new Error('Please enter a date for "Joined before"')
}

function sessionReportQuery() {
  const query = getQuery()
  validSessionDateRanges(query)
  return query
}

function usageReportQuery() {
  const query = getQuery()
  validJoinedDateRanges(query)
  validSessionDateRanges(query)
  return query
}

function errorHandler(errorMessage = '') {
  isGeneratingReport.value = false
  error.value = errorMessage
    ? errorMessage
    : 'There was a problem with retrieving the report'
}

function handleReportFailure(err: unknown) {
  if (isAxiosError<{ err: string }>(err) && err.status === 422)
    errorHandler(err.response?.data.err)
  else errorHandler()
}

async function generateSessionReport() {
  if (isGeneratingReport.value) return
  isGeneratingReport.value = true
  error.value = ''

  let query
  try {
    query = sessionReportQuery()
  } catch (err) {
    errorHandler(err instanceof Error ? err.message : undefined)
    return
  }

  try {
    const {
      data: { sessions },
    } = await NetworkService.adminGetSessionReport(query)
    if (sessions.length === 0) error.value = 'No sessions meet the criteria'
    else
      exportToCsv(
        `${fileTitle.value}_Session_Report_${todaysDate.value}.csv`,
        sessions
      )

    isGeneratingReport.value = false
  } catch (err) {
    handleReportFailure(err)
  }
}

async function generateUsageReport() {
  if (isGeneratingReport.value) return
  isGeneratingReport.value = true
  error.value = ''

  let query
  try {
    query = usageReportQuery()
  } catch (err) {
    errorHandler(err instanceof Error ? err.message : undefined)
    return
  }

  try {
    const {
      data: { students },
    } = await NetworkService.adminGetUsageReport(query)
    if (students.length === 0) error.value = 'No students meet the criteria'
    else
      exportToCsv(
        `${fileTitle.value}_Usage_Report_${todaysDate.value}.csv`,
        students
      )

    isGeneratingReport.value = false
  } catch (err) {
    handleReportFailure(err)
  }
}
</script>

<style lang="scss" scoped>
.admin-reports {
  background: #fff;
  margin: 10px;
  padding: 10px;
  border-radius: 8px;

  @include breakpoint-above('medium') {
    margin: 40px;
    padding: 40px;
  }
}

input {
  min-width: 180px;
}

.filter-panel {
  @include flex-container(column, space-between, flex-start);
  flex-wrap: wrap;
  border-radius: 8px;

  &__row {
    @include flex-container(row);
    gap: 16px;
  }

  &__session-range {
    @include flex-container(row);
  }

  &__partner-select,
  &__high-school-list {
    width: 400px;
  }
}

.col {
  @include flex-container(column, flex-start, flex-start);
  margin: 0.4em 0;
  padding-left: 0;
  @include breakpoint-above('medium') {
    margin-right: 10px;
  }
}

.report-btn {
  height: 60px;
  background-color: white;
  border: 1px solid $c-border-grey;
  font-size: 16px;
  font-weight: 600;
  color: $c-success-green;
  width: 250px;
  margin-bottom: 1em;
  display: block;

  &:hover {
    background-color: $c-success-green;
    color: white;
  }

  &:disabled {
    color: $c-background-grey;
    background-color: $c-secondary-grey;
  }
}

.error {
  margin: 64px 0;
  font-size: 16px;
}
</style>
