<template>
  <div class="admin-ineligible-students">
    <page-control
      :page="page"
      :isFirstPage="isFirstPage"
      :isLastPage="isLastPage"
      @nextPage="nextPage"
      @previousPage="previousPage"
    />
    <div class="list-wrapper">
      <table>
        <thead>
          <tr>
            <th scope="col">Created At</th>
            <th scope="col">Email</th>
            <th scope="col">Median income</th>
            <th scope="col">Zip code</th>
            <th scope="col">School</th>
            <th scope="col">School approval status</th>
          </tr>
        </thead>
        <ineligible-student-list-item
          v-for="student in ineligibleStudents"
          :key="student.email"
          :student="student"
        />
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import NetworkService from '@/services/NetworkService'
import IneligibleStudentListItem from '@/components/Admin/IneligibleStudentListItem.vue'
import PageControl from '@/components/Admin/PageControl.vue'
import type { IneligibleStudentsWithSchoolInfoPublic } from '@upchieve/api-contracts/eligibility'

const route = useRoute()
const router = useRouter()

const page = ref(1)
const ineligibleStudents = ref<IneligibleStudentsWithSchoolInfoPublic[]>([])
const isLastPage = ref(false)

const isFirstPage = computed(() => page.value === 1)

async function setPage(newPage: number) {
  page.value = newPage
  router.replace({
    path: '/admin/ineligible-students',
    query: { page: newPage },
  })
  const { ineligibleStudents: students, isLastPage: lastPage } =
    await NetworkService.adminGetIneligibleStudents(newPage)
  ineligibleStudents.value = students
  isLastPage.value = lastPage
}

function nextPage() {
  setPage(page.value + 1)
}

function previousPage() {
  setPage(page.value - 1)
}

setPage(parseInt(String(route.query.page)) || page.value)
</script>

<style lang="scss" scoped>
table {
  min-width: 750px;
  max-width: 1200px;
  overflow-x: scroll;
}

th {
  padding: 20px 40px;
}

.list-wrapper {
  overflow-x: scroll;
}

.admin-ineligible-students {
  background: #fff;
  margin: 10px;
  border-radius: 8px;
  overflow: hidden;

  @include breakpoint-above('medium') {
    margin: 40px;
  }
}
</style>
