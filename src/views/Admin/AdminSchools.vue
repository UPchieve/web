<template>
  <div class="schools">
    <div class="schools__search-panel">
      <form @submit.prevent="submitQuery" autocomplete="off">
        <FormInput
          v-model="name"
          label="School Name"
          placeholder="School Name"
          :isRequired="false"
        />
        <FormInput
          v-model="city"
          label="School City"
          placeholder="School City"
          :isRequired="false"
        />
        <FormInput
          v-model="ncesId"
          label="NCES Id"
          placeholder="NCES Id"
          :isRequired="false"
        />
        <FormSearchableSelect
          v-model="state"
          label="School State"
          name="state"
          placeholder="School State"
          optionTextField="label"
          :options="STATES_WITH_ABBREVIATIONS"
          :reduce="reduceOption"
        />
        <FormSelect
          v-model="isPartner"
          name="isPartner"
          label="Is Partner School"
          placeholder="Is Partner School"
          optionTextField="label"
          :options="isPartnerOptions"
          :reduce="reduceOption"
        />

        <button class="uc-form-button" type="submit" @click="submitQuery">
          Search
        </button>
      </form>
    </div>
    <loader v-if="isLoading" class="uc-column justify-center items-center" />
    <div v-else>
      <div class="list-wrapper">
        <div class="list">
          <page-control
            :page="page"
            :perPageLimit="limit"
            :totalCount="totalCount"
            :isFirstPage="isFirstPage"
            :isLastPage="isLastPage"
            @nextPage="nextPage"
            @previousPage="previousPage"
          />
          <table>
            <tr>
              <th class="col-lg">School Name</th>
              <th class="col-md">Location</th>
              <th class="col-sm">Admin Approved</th>
              <th class="col-sm">Approved</th>
              <th class="col-sm">Partner</th>
            </tr>
            <school-list-item
              v-for="school in schools"
              :key="school.id"
              :school="school"
            />
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRoute, useRouter, type LocationQueryValue } from 'vue-router'
import { toastController } from '@ionic/vue'
import NetworkService from '@/services/NetworkService'
import FormInput from '@/components/FormInput.vue'
import FormSearchableSelect from '@/components/FormInputs/FormSearchableSelect.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import Loader from '@/components/Loader.vue'
import PageControl from '@/components/Admin/PageControl.vue'
import SchoolListItem from '@/components/Admin/SchoolListItem.vue'
import { STATES_WITH_ABBREVIATIONS } from '@/consts'
import type { AdminSchool } from '@/types/schools'

type Option = { label: string; value: string }

const route = useRoute()
const router = useRouter()

const limit = 15
const isPartnerOptions: Option[] = [
  { label: 'True', value: 'true' },
  { label: 'False', value: 'false' },
  { label: 'All', value: '' },
]

const isLoading = ref(false)
const page = ref(1)
const totalCount = ref<number>()
const isLastPage = ref(true)
const schools = ref<AdminSchool[]>([])
const name = ref('')
const city = ref('')
const ncesId = ref('')
const state = ref('')
const isPartner = ref('')

const isFirstPage = computed(() => page.value === 1)

function reduceOption(option: Option) {
  return option.value
}

function stringQueryOrFallback(
  value: LocationQueryValue | LocationQueryValue[] | undefined,
  fallback: string
) {
  return typeof value === 'string' ? value : fallback
}

const { query } = route
page.value = parseInt(stringQueryOrFallback(query.page, String(page.value)))
name.value = stringQueryOrFallback(query.name, name.value)
city.value = stringQueryOrFallback(query.city, city.value)
ncesId.value = stringQueryOrFallback(query.ncesId, ncesId.value)
state.value = stringQueryOrFallback(query.state, state.value)
isPartner.value = stringQueryOrFallback(query.isPartner, isPartner.value)

getSchools()

function setPage(newPage: number) {
  page.value = newPage
  schools.value = []
  getSchools()
}

function nextPage() {
  setPage(page.value + 1)
}

function previousPage() {
  setPage(page.value - 1)
}

function submitQuery() {
  page.value = 1
  getSchools()
}

async function getSchools() {
  isLoading.value = true

  try {
    const queryData = {
      name: name.value,
      city: city.value,
      state: state.value,
      ncesId: ncesId.value,
      isPartner: isPartner.value,
      page: page.value,
    }
    router.replace({
      path: '/admin/schools',
      query: queryData,
    })

    const { data } = await NetworkService.adminGetSchools(queryData)
    totalCount.value = data.totalCount
    schools.value = data.schools
    isLastPage.value = data.isLastPage
  } catch {
    const toast = await toastController.create({
      message: 'Failed to get schools.',
      color: 'danger',
      duration: 2000,
      position: 'bottom',
    })
    await toast.present()
  } finally {
    isLoading.value = false
  }
}
</script>

<style lang="scss" scoped>
.schools {
  background-color: #fff;
  margin: 10px;
  padding: 10px;
  border-radius: 8px;

  @include breakpoint-above('medium') {
    margin: 40px;
    padding: 40px;
  }

  &__search-panel {
    margin: auto;
    max-width: 700px;
  }
}

.list-wrapper {
  overflow-x: scroll;
}

.list {
  width: 100%;
}

.uc-form-button {
  margin: 2em 0 4em 0;
  padding: 1em 1.6em;
  border: 1px solid $c-border-grey;
}

table {
  table-layout: fixed;
  width: 100%;

  .col-lg {
    width: 45%;
  }

  .col-md {
    width: 30%;
  }

  .col-sm {
    width: 15%;
  }
}
</style>
