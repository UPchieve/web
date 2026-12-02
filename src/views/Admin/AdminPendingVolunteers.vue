<template>
  <div class="pending-volunteers">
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
            <th scope="col">Waiting since</th>
            <th scope="col">Name</th>
            <th scope="col">Email</th>
          </tr>
        </thead>
        <pending-volunteer-list-item
          v-for="volunteer in volunteers"
          :key="volunteer.id"
          :volunteer="volunteer"
        />
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import NetworkService from '@/services/NetworkService'
import PendingVolunteerListItem from '@/components/Admin/PendingVolunteerListItem.vue'
import PageControl from '@/components/Admin/PageControl.vue'
import type { VolunteerToReviewPublic } from '@upchieve/api-contracts/volunteers'

const route = useRoute()
const router = useRouter()

const page = ref(1)
const volunteers = ref<VolunteerToReviewPublic[]>([])
const isLastPage = ref(false)

const isFirstPage = computed(() => page.value === 1)

async function setPage(newPage: number) {
  page.value = newPage
  volunteers.value = []
  router.replace({
    path: '/admin/volunteers/review',
    query: { page: newPage },
  })
  const { volunteers: loaded, isLastPage: lastPage } =
    await NetworkService.adminGetVolunteersToReview(newPage)
  volunteers.value = loaded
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
th {
  padding: 20px 40px;
}

.pending-volunteers {
  background: #fff;
  margin: 10px;
  border-radius: 8px;
  overflow: hidden;

  @include breakpoint-above('medium') {
    margin: 40px;
  }
}
</style>
