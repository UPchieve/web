<template>
  <div class="admin-reports">
    <div class="filter-panel">
      <div class="col">
        <div class="filter-panel__row">
          <FormDateInput
            label="From"
            name="volunteer-report-from"
            v-model="startDate"
            placeholder="mm/dd/yyyy"
          />
          <FormDateInput
            label="To"
            name="volunteer-reports-to"
            v-model="endDate"
            placeholder="mm/dd/yyyy"
          />
        </div>
      </div>

      <div class="col">
        <div>
          <FormSelect
            name="volunteer-partner-org"
            class="filter-panel__partner-select"
            :options="volunteerPartnerOrgs"
            label="Volunteer partner org"
            v-model="volunteerPartnerOrg"
            option-text-field="name"
          />
        </div>
      </div>
    </div>

    <p class="error" data-testid="report-error">{{ error }}</p>
    <Loader v-if="isGeneratingReport" />

    <button
      type="button"
      class="report-btn"
      data-testid="analytics-report-button"
      @click="generatePartnerAnalyticsReport"
      :disabled="isGeneratingReport"
    >
      Generate Corporate Partner Analytics Report
    </button>

    <button
      type="button"
      class="report-btn"
      data-testid="telecom-report-button"
      @click="generateTelecomReport"
      :disabled="isGeneratingReport"
    >
      Generate Telecom Report
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import NetworkService, { isNetworkError } from '@/services/NetworkService'
import Loader from '@/components/Loader.vue'
import { dayjs } from '@/utils/time-utils'
import exportToCsv from '@/utils/export-to-csv'
import fileDownload from '@/utils/file-download'
import FormDateInput from '@/components/FormInputs/FormDateInput.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import type { VolunteerPartnerOrgPublic } from '@/contracts/partner-orgs'

const error = ref('')
const isGeneratingReport = ref(false)
const volunteerPartnerOrgs = ref<VolunteerPartnerOrgPublic[]>([])
const volunteerPartnerOrg = ref<Partial<VolunteerPartnerOrgPublic>>({})
const startDate = ref('')
const endDate = ref('')

const todaysDate = computed(() => dayjs().format('MMMM_D'))

onMounted(async () => {
  const { partnerOrgs } = await NetworkService.adminGetVolunteerPartners()
  volunteerPartnerOrgs.value = partnerOrgs
})

async function generatePartnerAnalyticsReport() {
  if (isGeneratingReport.value) return
  isGeneratingReport.value = true
  error.value = ''

  const query = getQuery()

  try {
    const report = await NetworkService.adminGetPartnerAnalyticsReport(query)
    fileDownload(
      report,
      `${volunteerPartnerOrg.value.name}-analytics-report.xlsx`
    )
    isGeneratingReport.value = false
  } catch (e) {
    if (!isNetworkError(e) || !(e.responseData instanceof ArrayBuffer)) {
      throw e
    }
    const data = convertBufferToObject(e.responseData)
    if (e.status === 422) {
      errorHandler(
        typeof data === 'object' &&
          data !== null &&
          'err' in data &&
          typeof data.err === 'string'
          ? data.err
          : undefined
      )
    } else errorHandler()
  }
}

async function generateTelecomReport() {
  if (isGeneratingReport.value) return
  isGeneratingReport.value = true
  error.value = ''

  const query = getQuery()
  try {
    const { data } = await NetworkService.adminGetVolunteerTelecomReport(query)

    if (data.length === 0)
      error.value = 'Unable to find any data that meets your request'
    else {
      exportToCsv(
        `${volunteerPartnerOrg.value.name}_Telecom_Report_${todaysDate.value}`,
        data
      )
    }
    isGeneratingReport.value = false
  } catch {
    errorHandler()
  }
}

function getQuery() {
  return {
    startDate: dayjs(startDate.value).utc().startOf('day').format('MM-DD-YYYY'),
    endDate: dayjs(endDate.value).utc().startOf('day').format('MM-DD-YYYY'),
    partnerOrg: volunteerPartnerOrg.value.key || '',
  }
}

function errorHandler(errorMessage = '') {
  isGeneratingReport.value = false
  error.value = errorMessage
    ? errorMessage
    : 'There was a problem with retrieving the report'
}

function convertBufferToObject(buffer: ArrayBuffer): unknown {
  const decoder = new TextDecoder('utf8')
  return JSON.parse(decoder.decode(buffer))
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
  color: $c-error-red;
  text-align: left;
  margin: 2em 0;
  font-size: 16px;
}
</style>
