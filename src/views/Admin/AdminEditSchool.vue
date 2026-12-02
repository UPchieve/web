<template>
  <div class="edit-school">
    <button class="back-button" @click="goBack" type="button">← Back</button>

    <form autocomplete="off" @submit="submitUpdate">
      <div class="edit-school__input-row">
        <label for="name" class="uc-form-label">School name</label>
        <input id="name" type="text" autocomplete="off" v-model="name" />
      </div>

      <div class="edit-school__input-row">
        <label for="city" class="uc-form-label">School city</label>
        <input id="city" type="text" autocomplete="off" v-model="city" />
      </div>

      <div class="edit-school__input-row">
        <label class="uc-form-label">School state</label>
        <v-select-legacy
          class="edit-school__state-select"
          id="state"
          v-model="state"
          :options="states"
          label="label"
          :searchable="true"
          :reduce="(option: (typeof states)[number]) => option.value"
        />
      </div>
      <div class="edit-school__input-row">
        <label for="zip" class="uc-form-label">School ZIP code</label>
        <input id="zip" type="text" autocomplete="off" v-model="zip" />
      </div>

      <div class="edit-school__input-row">
        <label for="is-approved" class="uc-form-label">Admin Approved</label>
        <select
          name="is-approved"
          id="is-approved"
          autocomplete="off"
          v-model="isAdminApproved"
        >
          <option value="true">True</option>
          <option value="false">False</option>
        </select>
      </div>

      <p class="error" v-if="error">{{ error }}</p>
      <button class="uc-form-button" type="submit">Update</button>
    </form>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import NetworkService from '@/services/NetworkService'
import { STATES_WITH_ABBREVIATIONS as states } from '@/consts'
import type { AdminSchool } from '@/types/schools'

const props = defineProps<{
  school: AdminSchool
  toggleEditMode: () => void
  getSchool: () => void
}>()

const name = ref(props.school.name)
const city = ref(props.school.city)
const zip = ref(props.school.zip)
const state = ref(props.school.state)
// The select's string option values replace this boolean once the admin changes it.
const isAdminApproved = ref<boolean | string>(props.school.isAdminApproved)
const error = ref('')

async function submitUpdate(event: Event) {
  event.preventDefault()

  const data = {
    name: name.value,
    city: city.value,
    state: state.value,
    // The API accepts a missing zip, and the select writes 'true'/'false' strings.
    zip: zip.value as string,
    isApproved: isAdminApproved.value as boolean,
  }

  try {
    await NetworkService.adminUpdateSchool(props.school.id, data)

    props.getSchool()
    props.toggleEditMode()
  } catch {
    error.value = 'There was a problem updating the school.'
  }
}

function goBack() {
  props.toggleEditMode()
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

.edit-school {
  text-align: left;

  &__input-row {
    @include flex-container(row, flex-start, center);
    margin-bottom: 1em;
  }

  &__state-select {
    display: inline-block;
    width: 400px;
  }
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
</style>
