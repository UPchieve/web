<template>
  <div class="admin-test-audience">
    <div class="search-panel">
      This tool uses "user value" in Gleap - "add to audience" sets value to $1,
      "remove from audience" sets value to "not set".
      <br />
      <br />
      <div class="col">
        <div class="row">
          <label for="user-id" class="uc-form-label">User Email</label>
          <input id="user-id" type="text" autocomplete="off" v-model="query" />
          <p v-if="error" class="error">{{ error }}</p>
        </div>
        <button
          class="uc-form-button"
          type="button"
          @click="addToAudience"
          :disabled="!query"
        >
          Add To Audience
        </button>
        <button
          class="uc-form-button"
          type="button"
          @click="removeFromAudience"
          :disabled="!query"
        >
          Remove From Audience
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import Gleap from 'gleap'
import NetworkService from '@/services/NetworkService'

const query = ref('')
const error = ref('')

async function setAudienceValue(value: number) {
  error.value = ''
  try {
    const user = await NetworkService.adminGetUserIdFromEmail(query.value)
    const { userId } = user.data
    if (!userId) throw new Error('No user with that email')
    Gleap.identify(userId, { value })
  } catch {
    error.value = 'An error occurred'
  }
}

const addToAudience = () => setAudienceValue(1)
const removeFromAudience = () => setAudienceValue(0)
</script>

<style lang="scss" scoped>
input {
  width: 400px;
  padding: 0.4em 0;
  padding-left: 0.5em;
  border: 1px solid #d6e0ef;
}

p {
  text-align: left;
}

.admin-test-audience {
  background: #fff;
  margin: 10px;
  padding: 10px;
  border-radius: 8px;

  @include breakpoint-above('medium') {
    margin: 40px;
    padding: 40px;
  }
}

.error {
  color: $c-error-red;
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
  margin-top: 1em;
  padding: 1em 1.6em;
  border: 1px solid $c-border-grey;
  margin-right: 1em;
}
</style>
