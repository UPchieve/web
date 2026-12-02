<template>
  <div>
    <autocomplete
      :search="autocompleteSchool"
      :get-result-value="getSchoolDisplayName"
      base-class="uc-autocomplete"
      auto-select
      :placeholder="placeholder"
      :aria-label="placeholder"
      :debounce-time="500"
      @submit="handleSelectHighSchool"
      @input="setHighSchool"
    ></autocomplete>
  </div>
</template>

<script setup lang="ts">
import Autocomplete from '@trevoreyre/autocomplete-vue'
import NetworkService from '@/services/NetworkService'
import type { SchoolPublic } from '@upchieve/api-contracts/eligibility'

const props = defineProps<{
  setHighSchool: (school: SchoolPublic | Event) => void
  placeholder?: string
}>()

async function autocompleteSchool(input: string): Promise<SchoolPublic[]> {
  if (input.length < 3) return []

  const response = await NetworkService.searchSchool({
    query: input,
  })
  return response.results
}

function getSchoolDisplayName(school: SchoolPublic) {
  return `${school.name} (${school.city}, ${school.state})`
}

function handleSelectHighSchool(school: SchoolPublic) {
  props.setHighSchool(school)
}
</script>

<style lang="scss" scoped></style>
