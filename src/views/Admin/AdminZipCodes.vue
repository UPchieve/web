<template>
  <div class="admin-zip-codes">
    <div class="search-panel" @keydown="keyboardListener">
      <div class="col">
        <div class="row">
          <label for="zip-code" class="uc-form-label">Zip Code</label>
          <input id="zip-code" type="text" autocomplete="off" v-model="query" />
          <p v-if="error" class="error">{{ error }}</p>
        </div>

        <button
          class="uc-form-button"
          type="button"
          @click="getZipCodes"
          :disabled="!query || query.length !== 5"
        >
          Search
        </button>
      </div>
    </div>

    <div class="zip-code__container" v-if="zipCode?.zipCode">
      <p>
        <span class="zip-code__title">Zip Code:</span> {{ zipCode.zipCode }}
      </p>
      <p>
        <span class="zip-code__title">Median Income:</span>
        {{ zipCode.medianIncome }}
      </p>
      <p>
        <span class="zip-code__title">Median CBSA Income:</span>
        {{ zipCode.cbsaIncome }}
      </p>
      <p>
        <span class="zip-code__title">Median State Income:</span>
        {{ zipCode.stateIncome }}
      </p>
      <p>
        <span class="zip-code__title">Eligible:</span>
        {{ zipCode.isEligible }}
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import NetworkService from '@/services/NetworkService'
import type { ZipCodePublic } from '@upchieve/api-contracts/eligibility'

const query = ref('')
const zipCode = ref<ZipCodePublic | null>(null)
const error = ref('')

async function getZipCodes() {
  error.value = ''
  try {
    const { zipCode: found } = await NetworkService.adminGetZipCodes(
      query.value
    )

    zipCode.value = found
  } catch {
    zipCode.value = null
    error.value = 'Unable to find a matching zip code'
  }
}

function keyboardListener(event: KeyboardEvent) {
  if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
    getZipCodes()
  }
}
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

.admin-zip-codes {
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
}

.zip-code {
  &__container {
    margin-top: 2em;
  }

  &__title {
    font-weight: 500;
  }
}
</style>
