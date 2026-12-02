<template>
  <tr @click="router.push(`/admin/school/${school.id}`)" class="list-item">
    <td>{{ school.name }}</td>
    <td>
      <div>{{ school.city }}, {{ school.state }}</div>
      <div>{{ school.zip }}</div>
    </td>
    <td>{{ adminApprovalStatus }}</td>
    <td>{{ approvalStatus }}</td>
    <td>{{ partnerStatus }}</td>
  </tr>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import type { AdminSchool } from '@/types/schools'

defineOptions({ name: 'SchoolListItem' })

const props = defineProps<{
  school: AdminSchool
}>()

const router = useRouter()

const adminApprovalStatus = computed(() =>
  props.school.isAdminApproved ? 'Yes' : 'No'
)
const approvalStatus = computed(() => (props.school.isApproved ? 'Yes' : 'No'))
const partnerStatus = computed(() => (props.school.isPartner ? 'Yes' : 'No'))
</script>

<style lang="scss" scoped>
.list-item {
  color: $c-soft-black;
  height: 60px;
  text-decoration: none;
  width: 100%;

  &:hover {
    cursor: pointer;
    background: #fbfbfb;
    text-decoration: none;
  }
}
</style>
