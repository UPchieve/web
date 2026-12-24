<script setup lang="ts">
import { computed, ref } from 'vue'
import NetworkService, {
  type NTHSApprovalResult,
} from '@/services/NetworkService'
import FormTextArea from '@/components/FormTextArea.vue'
import { plural } from '@/utils/plural'

const nthsChapertIds = ref<string>('')
const error = ref('')
const saving = ref(false)
const results = ref<NTHSApprovalResult[]>([])
const approved = computed(() =>
  results.value.filter(({ status }) => status === 'approved')
)
const alreadyApproved = computed(() =>
  results.value.filter(({ status }) => status === 'alreadyApproved')
)
const notApproved = computed(() =>
  results.value.flatMap(({ chapterId, status }) =>
    status === 'approved' || status === 'alreadyApproved'
      ? []
      : [{ chapterId, reason: REASONS[status] }]
  )
)
const REASONS: Record<
  Exclude<NTHSApprovalResult['status'], 'approved' | 'alreadyApproved'>,
  string
> = {
  missingAdvisor: 'No advisor on file',
  closed: 'Chapter is closed',
  notFound: 'Not found',
  failed: 'Something went wrong, and some people may have been emailed',
}
const UUIDregex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

function validate(uuids: string[]) {
  return uuids.map((id: string) => ({
    id,
    passed: UUIDregex.test(id),
  }))
}

async function onSubmitIds() {
  try {
    saving.value = true
    results.value = []
    const chapterIds = [
      ...new Set(
        nthsChapertIds.value
          .trim()
          .split(',')
          .map((v: string) => v.trim())
      ),
    ]

    const validated = validate(chapterIds)
    if (validated.every(({ passed }) => passed)) {
      const response = await NetworkService.adminNTHSAffiliateWithSchool({
        chapterIds,
      })
      results.value = response.results
      nthsChapertIds.value = notApproved.value
        .map(({ chapterId }) => chapterId)
        .join(', ')
      error.value = ''
    } else {
      error.value = `Not valid ids: ${validated
        .filter(({ passed }) => !passed)
        .map(({ id }) => id)
        .join(', ')}`
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="card">
    <h1>Approve NTHS Chapters</h1>

    <p>
      Grab the NTHS chapter ids from the NTHS Admin retool dashboard and paste
      them here. They should be comma separated. Once you hit submit, we will
      mark that group as approved and send out the related email
    </p>
    <form @submit.prevent="onSubmitIds" autocomplete="off">
      <form-text-area
        :rows="5"
        label="NTHS Chapter IDs"
        name="nths-chapter-ids"
        v-model="nthsChapertIds"
        @update:modelValue="error = ''"
        :customError="error"
        :is-required="false"
        :readOnly="saving"
      ></form-text-area>
      <div v-if="notApproved.length" class="error" role="alert">
        <p>These chapters were not approved:</p>
        <ul>
          <li v-for="{ chapterId, reason } in notApproved" :key="chapterId">
            {{ chapterId }} ({{ reason }})
          </li>
        </ul>
      </div>
      <div role="status">
        <p v-if="approved.length" class="success">
          {{ approved.length }} {{ plural(approved.length, 'chapter') }}
          approved.
        </p>
        <p v-if="alreadyApproved.length">
          Already approved, so no new email was sent:
          {{ alreadyApproved.map(({ chapterId }) => chapterId).join(', ') }}
        </p>
      </div>
      <div class="button-container">
        <button
          class="uc-form-button"
          type="submit"
          :disabled="nthsChapertIds.length === 0 || saving"
        >
          {{ saving ? 'Saving' : 'Submit' }}
        </button>
      </div>
    </form>
  </div>
</template>

<style lang="scss" scoped>
form {
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.error {
  color: $c-error-red;
}
.success {
  color: $c-success-green;
}
.button-container {
  display: flex;
  justify-content: end;
  align-items: center;
  gap: 24px;
  button {
    margin-top: 0;
    width: unset;
    padding: 12px 24px;
  }
}

.card {
  background: #fff;
  margin: 10px;
  padding: 10px;
  border-radius: 8px;
  max-width: 1000px;

  @include breakpoint-above('medium') {
    margin: 40px;
    padding: 40px;
  }
}
</style>
