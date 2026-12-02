<template>
  <tr class="list-item">
    <td class="list-item__cell">{{ readyForReviewAt }}</td>
    <td class="list-item__cell bold">
      <router-link :to="`/admin/users/${volunteer.id}`">{{
        fullName
      }}</router-link>
    </td>
    <td class="list-item__cell">{{ volunteer.email }}</td>
  </tr>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { dayjs } from '@/utils/time-utils'
import type { VolunteerToReviewPublic } from '@upchieve/api-contracts/volunteers'

defineOptions({ name: 'PendingVolunteerListItem' })

const props = defineProps<{
  volunteer: VolunteerToReviewPublic
}>()

const readyForReviewAt = computed(() =>
  dayjs(props.volunteer.readyForReviewAt).format('l, h:mm a')
)
const fullName = computed(
  () => `${props.volunteer.firstName} ${props.volunteer.lastName}`
)
</script>

<style lang="scss" scoped>
.list-item {
  padding: 20px 40px;
  text-decoration: none;
  color: $c-soft-black;

  &:hover {
    text-decoration: none;
  }

  &__cell {
    padding: 20px 40px;
    flex-basis: 100px;
    text-align: left;
    flex-grow: 1;
  }
}

.bold {
  font-weight: 600;
}
</style>
