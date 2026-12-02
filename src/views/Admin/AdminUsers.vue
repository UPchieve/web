<template>
  <div class="admin-users">
    <div class="search-panel" @keydown="keyboardListener">
      <div class="col">
        <div class="row">
          <label for="user-id" class="uc-form-label">User ID</label>
          <input id="user-id" type="text" autocomplete="off" v-model="userId" />
        </div>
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
      </div>
      <div class="row">
        <FormSelect
          id="partner-org"
          name="partner-org"
          class="option-select"
          :options="listedPartnerOrgs"
          label="Partner org"
          v-model="partnerOrg"
          option-text-field="displayName"
        />
      </div>
      <div class="row">
        <label for="email" class="uc-form-label">School</label>
        <input id="email" type="text" autocomplete="off" v-model="school" />
      </div>

      <div>
        <button class="uc-form-button" type="button" @click="getUsers">
          Search
        </button>
      </div>
    </div>
    <page-control
      :page="page"
      :isFirstPage="isFirstPage"
      :isLastPage="isLastPage"
      @nextPage="nextPage"
      @previousPage="previousPage"
    />
    <div class="list-wrapper">
      <div class="list">
        <div class="list-header">
          <p class="list-header__column">User ID</p>
          <p class="list-header__column">Created At</p>
          <p class="list-header__column">Name</p>
          <p class="list-header__column">Email</p>
          <p class="list-header__column">Roles</p>
        </div>
        <user-list-item v-for="user in users" :key="user.id" :user="user" />
      </div>
    </div>
    <page-control
      :page="page"
      :isFirstPage="isFirstPage"
      :isLastPage="isLastPage"
      @nextPage="nextPage"
      @previousPage="previousPage"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { isEqual } from 'lodash-es'
import NetworkService from '@/services/NetworkService'
import PageControl from '@/components/Admin/PageControl.vue'
import UserListItem from '@/components/Admin/UserListItem.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import type {
  StudentPartnerOrgsResponse,
  VolunteerPartnerOrgsResponse,
} from '@/contracts/partner-orgs'
import type { UserForAdminPublic } from '@/types/users'

type PartnerOrgOption = (
  | StudentPartnerOrgsResponse
  | VolunteerPartnerOrgsResponse
)['partnerOrgs'][number]

const route = useRoute()
const router = useRouter()

const page = ref(1)
const isLastPage = ref(true)
const users = ref<UserForAdminPublic[]>([])
const userId = ref('')
const firstName = ref('')
const lastName = ref('')
const email = ref('')
const listedPartnerOrgs = ref<PartnerOrgOption[]>([])
const partnerOrg = ref<Partial<PartnerOrgOption>>({})
const school = ref('')

const isFirstPage = computed(() => page.value === 1)

function stringifyQuery(value: unknown) {
  return value ? String(value) : ''
}

async function getUsers() {
  const data = {
    userId: userId.value,
    firstName: firstName.value,
    lastName: lastName.value,
    email: email.value,
    partnerOrg: partnerOrg.value.key ?? '',
    school: school.value,
    page: page.value.toString(),
  }
  if (!isEqual(data, route.query)) {
    router.replace({
      path: '/admin/users',
      query: data,
    })
  }
  const {
    data: { users: loaded, isLastPage: last },
  } = await NetworkService.adminGetUsers(data)
  users.value = loaded
  isLastPage.value = last
}

function setPage(newPage: number) {
  page.value = newPage
  users.value = []
  getUsers()
}

function nextPage() {
  setPage(page.value + 1)
}

function previousPage() {
  setPage(page.value - 1)
}

function keyboardListener(event: KeyboardEvent) {
  if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
    getUsers()
  }
}

async function loadPartnerOrgs(selectedKey: string) {
  const [studentPartnersResponse, volunteerPartnersResponse] =
    await Promise.all([
      NetworkService.adminGetVolunteerPartners(),
      NetworkService.adminGetStudentPartners(),
    ])

  const {
    data: { partnerOrgs: studentPartnerOrgs },
  } = studentPartnersResponse
  const {
    data: { partnerOrgs: volunteerPartnerOrgs },
  } = volunteerPartnersResponse

  listedPartnerOrgs.value = [...studentPartnerOrgs, ...volunteerPartnerOrgs]
  if (selectedKey) {
    const selected = listedPartnerOrgs.value.find(
      (org) => org.key === selectedKey
    )
    if (selected) partnerOrg.value = selected
  }
}

const query = route.query
page.value = parseInt(stringifyQuery(query.page)) || page.value
userId.value = stringifyQuery(query.userId) || userId.value
firstName.value = stringifyQuery(query.firstName) || firstName.value
lastName.value = stringifyQuery(query.lastName) || lastName.value
email.value = stringifyQuery(query.email) || email.value
school.value = stringifyQuery(query.school) || school.value
loadPartnerOrgs(stringifyQuery(query.partnerOrg))

onMounted(() => {
  const anyFieldHasData =
    userId.value ||
    firstName.value ||
    lastName.value ||
    email.value ||
    school.value
  if (anyFieldHasData) getUsers()
})
</script>

<style lang="scss" scoped>
input {
  width: 400px;
  padding: 0.4em 0;
  padding-left: 0.5em;
  border: 1px solid #d6e0ef;
}

.admin-users {
  background: #fff;
  margin: 10px;
  padding: 10px;
  border-radius: 8px;

  @include breakpoint-above('medium') {
    margin: 40px;
    padding: 40px;
  }
}

.search-panel {
  text-align: left;
}

.row {
  margin-bottom: 1em;
  margin-left: 0;
}

.option-select {
  display: inline-block;
  width: 400px;
}

.list-wrapper {
  overflow-x: auto;
}
.list {
  width: 100%;
  min-width: 750px;
}

.list-header {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 4px 40px 6px;
  border-bottom: 2px solid #d6e0ef;

  &__column {
    flex: 1;
    min-width: 0;
    padding-right: 12px;
    text-align: left;
    font-weight: 600;
    font-size: 0.8em;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #888;
  }
}

.uc-form-label {
  width: 100px;
  text-align: left;
}

.uc-form-button {
  margin-top: 1em;
  padding: 1em 1.6em;
  border: 1px solid $c-border-grey;
}
</style>
