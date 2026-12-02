<template>
  <div class="card">
    <h1>Roster Students</h1>
    <div
      v-if="msg"
      class="alert alert-success"
      :class="{
        'alert-danger': isError,
        'alert-warning': isWarning,
      }"
      role="alert"
    >
      {{ msg }}
    </div>
    <p>Create, update, or deactivate student profiles for a partner school.</p>
    <p>
      Rows with an email unassociated with any existing account will create a
      new account. Rows with an email associated with an existing account will
      update the associated account with values from the CSV. Rows with a value
      in <code>deactivatedOn</code> will first update the account with values
      from the CSV and then deactivate the student's partner org instance for
      this school as of that timestamp.
    </p>
    <p>
      Before submitting, please make sure the CSV file with the list of students
      has the proper fields, and the columns are labeled correctly.
    </p>
    <ul>
      <li><code>firstName</code> - required</li>
      <li><code>lastName</code> - required</li>
      <li>
        <code>gradeLevel</code> - required. Format as just the grade number, for
        e.g. <code>6</code> for 6th grade.
      </li>
      <li><code>email</code> - required</li>
      <li>
        <code>proxyEmail</code> - optional, but required if students are NOT
        able to receive emails from us.
        <ul>
          <li>
            The owner of the proxy email address will only receive
            password-related emails, i.e. password reset, or the initial "Set
            Password" email (if no password is provided for students).
          </li>
        </ul>
      </li>
      <li>
        <code>password</code> - optional, but required if students can't receive
        our emails and the <code>proxyEmail</code> is not willing to forward
        "Set Password" emails to students.
      </li>
      <li>
        <code>deactivatedOn</code> - optional. If set to a timestamp (e.g.
        <code>2026-05-12</code> or a full ISO date like
        <code>2026-05-12T00:00:00Z</code>), the student's partner org instance
        for the selected school is deactivated as of that timestamp. The student
        must already exist; the row will fail otherwise.
      </li>
    </ul>

    <form @submit.prevent="submit()" autocomplete="off">
      <div class="uc-form-element">
        <FormSelect
          name="partnerSchool"
          class="uc-form-select-input"
          label="School"
          placeholder="Select the partner school"
          v-model="partnerSchool"
          :options="partnerSchools"
          :is-required="true"
          option-text-field="schoolName"
        />
      </div>

      <div v-if="showPartnerSiteSelection()" class="uc-form-element">
        <FormSelect
          name="partnerSite"
          class="uc-form-select-input"
          placeholder="Select the partner site"
          v-model="partnerSite"
          label="Site"
          :options="getPartnerSites()"
          option-text-field="name"
          :is-required="true"
        />
      </div>

      <div class="uc-form-element">
        <label for="students">CSV File</label>
        <input
          id="students"
          type="file"
          accept=".csv"
          @change="updateFile"
          name="studentsFile"
          required
        />
      </div>

      <button class="uc-form-button" type="submit" :disabled="disableSubmit()">
        Submit
      </button>
    </form>

    <loader v-if="isSubmitting" overlay />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { AxiosError } from 'axios'
import NetworkService from '@/services/NetworkService'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import Loader from '@/components/Loader.vue'
import type { PartnerSchool } from '@/types/schools'

const isSubmitting = ref(false)
const msg = ref('')
const isError = ref(false)
const isWarning = ref(false)
const partnerSchools = ref<PartnerSchool[]>([])
const partnerSchool = ref<PartnerSchool>()
const partnerSite = ref<string>()
const studentDataFile = ref<File>()

onMounted(async () => {
  const { data } = await NetworkService.adminGetPartnerSchools()
  // The comparator never returns a negative, so the resulting order is
  // engine-dependent (API order in V8).
  partnerSchools.value = data.sort((a, b) =>
    Number(a.schoolName > b.schoolName)
  )
})

function clearData() {
  partnerSchool.value = undefined
  partnerSite.value = undefined
  studentDataFile.value = undefined
}

function getPartnerSites() {
  return partnerSchool.value?.partnerSites ?? []
}

function showPartnerSiteSelection() {
  return getPartnerSites().length > 0
}

function disableSubmit() {
  return !partnerSchool.value || !studentDataFile.value || isSubmitting.value
}

function updateFile(event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return
  const files = event.target.files
  if (files?.length) {
    studentDataFile.value = files[0]
  }
}

async function submit() {
  if (!partnerSchool.value || !studentDataFile.value) return

  isSubmitting.value = true
  msg.value = ''
  isError.value = false
  isWarning.value = false

  const formData = new FormData()
  formData.append('studentsFile', studentDataFile.value)
  formData.append('schoolId', partnerSchool.value.schoolId)
  formData.append('partnerKey', String(partnerSchool.value.partnerKey))
  if (partnerSite.value) {
    formData.append('partnerSite', partnerSite.value)
  }

  try {
    const { data } = await NetworkService.adminUploadRosterStudents(formData)

    const segments = []
    if (data.created?.length) {
      segments.push(`Created: ${data.created.map((u) => u.email).join(', ')}`)
    }
    if (data.updated?.length) {
      segments.push(`Updated: ${data.updated.map((u) => u.email).join(', ')}`)
    }
    if (data.deactivated?.length) {
      segments.push(
        `Deactivated: ${data.deactivated.map((u) => u.email).join(', ')}`
      )
    }
    if (data.failed?.length) {
      isWarning.value = true
      const entries = data.failed
        .map((u) => (u.reason ? `${u.email} (${u.reason})` : u.email))
        .join(', ')
      segments.push(`Failed: ${entries}`)
    }

    msg.value = [isWarning.value ? 'Warning!' : 'Success!', ...segments].join(
      '\n'
    )
  } catch (error) {
    msg.value = (error as AxiosError<{ err: string }>).response?.data.err ?? ''
    isError.value = true
  } finally {
    clearData()
    isSubmitting.value = false
  }
}
</script>

<style lang="scss" scoped>
.card {
  background: #fff;
  margin: 10px;
  padding: 10px;
  border-radius: 8px;

  @include breakpoint-above('medium') {
    margin: 40px;
    padding: 40px;
  }
}

.alert {
  margin: 25px 0;
  white-space: pre-line;
}
</style>
