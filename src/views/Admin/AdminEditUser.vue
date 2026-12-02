<template>
  <div class="edit-container">
    <button class="back-button" @click="goBack" type="button">← Back</button>

    <loader v-if="isLoading" />
    <form v-else autocomplete="off" class="col" @submit="submitUpdate">
      <div class="row">
        <label for="first-name" class="uc-form-label">First name</label>
        <input
          id="first-name"
          type="text"
          autocomplete="off"
          v-model="firstName"
        />
      </div>
      <div class="row">
        <label for="last-name" class="uc-form-label">Last name</label>
        <input
          id="last-name"
          type="text"
          autocomplete="off"
          v-model="lastName"
        />
      </div>
      <div class="row">
        <label for="email" class="uc-form-label">Email</label>
        <input id="email" type="text" autocomplete="off" v-model="email" />
      </div>
      <div class="row" v-if="hasStudentRole || hasVolunteerRole">
        <FormSelect
          label="Partner org"
          name="partner-org"
          :options="listedPartnerOrgs"
          v-model="partnerOrg"
          option-text-field="displayName"
        />
        <div class="clear-button-container">
          <button type="button" class="clear-button" @click="clearPartnerOrg">
            Clear
          </button>
        </div>
      </div>
      <div class="row" v-if="hasStudentRole && partnerOrgSites">
        <FormSelect
          label="Partner Site"
          name="partner-sites"
          :options="partnerOrgSites"
          v-model="partnerSite"
        />
      </div>

      <div class="row" v-if="hasStudentRole">
        <FormSelect
          label="Partner School"
          name="partner-school"
          :options="listedPartnerSchools"
          option-text-field="displayName"
          v-model="partnerSchool"
        />
      </div>

      <div class="row" v-if="isTeacher">
        <FormSchoolSearch
          v-model="school.id"
          :defaultValue="school.name"
          :hasDefaultValue="true"
          :isRequired="false"
          startSearchEvent=""
          cannotFindSchoolEvent=""
          selectedEvent=""
        />
      </div>

      <div class="row">
        <FormSelect
          label="Verified"
          id="verified"
          name="verified"
          :options="options"
          option-text-field="text"
          v-model="isVerified"
          :reduce="reduceOption"
        />
      </div>
      <div class="row">
        <FormSelect
          label="Banned"
          id="banned"
          name="banned"
          v-model="banType"
          :options="banOptions"
          option-text-field="text"
          data-testid="admin-edit-user-banned"
          :reduce="reduceOption"
        />
      </div>
      <div class="row">
        <FormSelect
          label="Deactivated"
          id="deactivated"
          name="deactivated"
          v-model="isDeactivated"
          :options="options"
          option-text-field="text"
          :reduce="reduceOption"
        />
      </div>
      <div class="row" v-if="hasVolunteerRole">
        <FormSelect
          id="approved"
          name="approved"
          label="Approved"
          v-model="isApproved"
          :options="options"
          option-text-field="text"
          :reduce="reduceOption"
        />
      </div>
      <p class="error" v-if="error">{{ error }}</p>
      <button class="uc-form-button" type="submit">Update</button>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import FormSchoolSearch from '@/components/FormSchoolSearch.vue'
import Loader from '@/components/Loader.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import NetworkService from '@/services/NetworkService'
import type {
  StudentPartnerOrgsResponse,
  VolunteerPartnerOrgsResponse,
} from '@/contracts/partner-orgs'
import type {
  UserBanType,
  UserForAdminDetailWithRoleContextPublic,
} from '@/types/users'
import {
  isTeacherUserType,
  hasStudentRole as userHasStudentRole,
  hasVolunteerRole as userHasVolunteerRole,
  isStudentVolunteer as userIsStudentVolunteer,
} from '@/utils/user-type'

type StudentPartnerOrg = StudentPartnerOrgsResponse['partnerOrgs'][number]
type PartnerOrg =
  | StudentPartnerOrg
  | VolunteerPartnerOrgsResponse['partnerOrgs'][number]
type UserUpdate = Parameters<typeof NetworkService.adminUpdateUser>[1]

const props = defineProps<{
  user: UserForAdminDetailWithRoleContextPublic
  toggleEditMode: () => void
  getUser: () => void
}>()

const options = [
  { text: 'False', value: false },
  { text: 'True', value: true },
]

const firstName = ref('')
const lastName = ref<string | undefined>('')
const email = ref('')
const partnerOrg = ref<Partial<PartnerOrg>>({})
const partnerSchool = ref<Partial<StudentPartnerOrg>>({})
const partnerSite = ref('')
const isVerified = ref(false)
const banType = ref<UserBanType | null>(null)
const isDeactivated = ref(false)
const isApproved = ref<boolean | undefined>(false)
const banOptions = ref<{ text: string; value: UserBanType | null }[]>([])
const listedPartnerOrgs = ref<PartnerOrg[]>([])
const listedPartnerSchools = ref<StudentPartnerOrg[]>([])
const school = ref<{ id: string | null; name: string }>({ id: '', name: '' })
const isLoading = ref(false)
const error = ref('')

const isTeacher = computed(() => isTeacherUserType(props.user.userType))
const hasStudentRole = computed(() =>
  userHasStudentRole(props.user?.roles ?? [])
)
const hasVolunteerRole = computed(() =>
  userHasVolunteerRole(props.user?.roles ?? [])
)
const isStudentVolunteer = computed(() =>
  userIsStudentVolunteer(props.user?.roles ?? [])
)
const partnerOrgSites = computed(() =>
  'sites' in partnerOrg.value ? partnerOrg.value.sites : undefined
)

function reduceOption<T>(option: { value: T }) {
  return option.value
}

async function loadForm() {
  isLoading.value = true
  try {
    banOptions.value =
      (hasVolunteerRole.value && !isStudentVolunteer.value) || isTeacher.value
        ? [
            { text: 'None', value: null },
            { text: 'Complete Ban', value: 'complete' },
            { text: 'Live Media Ban', value: 'live_media' },
          ]
        : [
            { text: 'None', value: null },
            { text: 'Complete Ban', value: 'complete' },
            { text: 'Shadow Ban', value: 'shadow' },
            { text: 'Live Media Ban', value: 'live_media' },
          ]

    let activeSchoolPartnerName = ''

    if (hasVolunteerRole.value && !hasStudentRole.value) {
      const response = await NetworkService.adminGetVolunteerPartners()
      listedPartnerOrgs.value = response.data.partnerOrgs
    } else if (hasStudentRole.value) {
      const response = await NetworkService.adminGetStudentPartners()
      const activeSchoolPartnerResponse =
        await NetworkService.adminGetActivePartnersForStudent(props.user.id)

      const orgs: StudentPartnerOrg[] = []
      const schools: StudentPartnerOrg[] = []
      for (const org of response.data.partnerOrgs) {
        if (org.isSchool) schools.push(org)
        else orgs.push(org)
      }
      listedPartnerOrgs.value = orgs
      listedPartnerSchools.value = schools

      for (const partner of activeSchoolPartnerResponse.data.activePartners) {
        if (partner.schoolId) activeSchoolPartnerName = partner.name
      }
    } else if (isTeacher.value) {
      const response = await NetworkService.adminGetSchool(
        String(props.user.schoolId)
      )
      school.value = response.data.school
    }

    firstName.value = props.user.firstName
    lastName.value = props.user.lastName
    email.value = props.user.email
    partnerSite.value = props.user.partnerSite || ''
    isVerified.value = props.user.verified
    banType.value = props.user.banType ?? null
    isDeactivated.value = props.user.isDeactivated
    isApproved.value = props.user.isApproved
    partnerOrg.value = {}

    for (const org of listedPartnerOrgs.value) {
      if (
        org.name === props.user.studentPartnerOrg ||
        org.name === props.user.volunteerPartnerOrg
      ) {
        partnerOrg.value = org
        break
      }
    }

    for (const org of listedPartnerSchools.value) {
      if (activeSchoolPartnerName === org.name) {
        partnerSchool.value = org
        break
      }
    }
  } catch {
    error.value = 'Failed to set up component. Please refresh and try again.'
  } finally {
    isLoading.value = false
  }
}

loadForm()

async function submitUpdate(event: Event) {
  isLoading.value = true
  event.preventDefault()
  const data: UserUpdate = {
    firstName: firstName.value,
    lastName: lastName.value,
    email: email.value,
    partnerOrg: partnerOrg.value.key ?? '',
    partnerSite: partnerOrgSites.value?.includes(partnerSite.value)
      ? partnerSite.value
      : '',
    isVerified: isVerified.value,
    banType: banType.value,
    isDeactivated: isDeactivated.value,
    isApproved: isApproved.value,
    partnerSchool: partnerSchool.value.key ?? '',
    schoolId: school.value.id,
  }

  try {
    await NetworkService.adminUpdateUser(props.user.id, data)
    props.getUser()
    props.toggleEditMode()
  } catch {
    error.value = 'There was a problem updating the user.'
  } finally {
    isLoading.value = false
  }
}

function goBack() {
  props.toggleEditMode()
}

function clearPartnerOrg(event: Event) {
  event.preventDefault()
  partnerOrg.value = {}
}
</script>

<style lang="scss" scoped>
input,
select {
  width: 400px;
  padding: 0.4em 0;
  padding-left: 0.5em;
  border: 1px solid #d6e0ef;
}

.edit-container {
  text-align: left;
  margin: 40px;
}
.row {
  margin-bottom: 1em;
  margin-left: 0;
}
.uc-form-label {
  width: 100px;
  text-align: left;
}
.uc-form-button {
  margin-top: 2em;
  padding: 1em 1.6em;
  border: 1px solid $c-border-grey;
}

.back-button {
  border: none;
  background-color: transparent;
  color: #417db1;
  padding: 0.4em 1em;
  margin-bottom: 2em;
  cursor: pointer;

  &:hover {
    border-radius: 20px;
    background: #f7fcfe;
  }
}

.error {
  color: $c-error-red;
  margin: 2em 0;
}

.clear-button-container {
  margin-top: 6px;
  width: 100%;
  text-align: right;
}

.clear-button {
  font-size: 14px;
  color: $c-information-blue;
}
</style>
