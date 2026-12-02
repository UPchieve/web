<template>
  <div class="admin-sessions">
    <AdminReviewTabs />
    <div>
      <label for="studentFirstName">Student First Name</label>
      <input
        id="studentFirstName"
        type="text"
        class="ml-1"
        v-model="studentFirstName"
        autocomplete="off"
      />
      <button type="button" class="uc-form-button" @click="submitFilters">
        Filter
      </button>
    </div>
    <page-control
      :page="page"
      :isFirstPage="isFirstPage"
      :isLastPage="isLastPage"
      @nextPage="nextPage"
      @previousPage="previousPage"
    />
    <loader v-if="isLoading" class="uc-column items-center"></loader>
    <sessions-list v-else :sessions="sessions" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { SessionsToReviewPublic } from '@upchieve/api-contracts/sessions'
import AdminReviewTabs from '@/components/Admin/AdminReviewTabs.vue'
import NetworkService from '@/services/NetworkService'
import SessionsList from '@/components/Admin/SessionsList.vue'
import PageControl from '@/components/Admin/PageControl.vue'
import Loader from '@/components/Loader.vue'

const route = useRoute()
const router = useRouter()

const page = ref(1)
const sessions = ref<SessionsToReviewPublic[]>([])
const isLastPage = ref(false)
const studentFirstName = ref('')
const isLoading = ref(true)

const isFirstPage = computed(() => page.value === 1)

const { page: pageQuery, studentFirstName: nameQuery } = route.query
studentFirstName.value = String(nameQuery || studentFirstName.value)
setPage(parseInt(String(pageQuery)) || page.value)

function setPage(newPage: number) {
  page.value = newPage
  getSessions()
}

function nextPage() {
  setPage(page.value + 1)
}

function previousPage() {
  setPage(page.value - 1)
}

async function submitFilters() {
  page.value = 1
  getSessions()
}

async function getSessions() {
  isLoading.value = true
  const query = {
    page: page.value,
    studentFirstName: studentFirstName.value,
  }
  router.replace({
    path: '/admin/sessions/review',
    query,
  })
  const {
    data: { sessions: fetched, isLastPage: last },
  } = await NetworkService.adminGetSessionsToReview(
    page.value,
    studentFirstName.value
  )
  sessions.value = fetched
  isLastPage.value = last
  isLoading.value = false
}
</script>

<style lang="scss" scoped>
.admin-sessions {
  background: #fff;
  margin: 10px;
  padding: 10px;
  border-radius: 8px;
  overflow: hidden;

  @include breakpoint-above('medium') {
    margin: 40px;
    padding: 40px;
  }
}

.ml-1 {
  margin-left: 0.25rem;
  border: 1px solid $c-secondary-grey;
  padding: 0.4em;
  border-radius: 2px;
}
</style>
