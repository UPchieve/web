<template>
  <LeftQueueToast />
  <volunteer-dashboard v-if="isVolunteer" v-bind="$attrs" />
  <student-dashboard v-else-if="isStudent" v-bind="$attrs" />
  <teacher-dashboard v-else-if="isTeacher" v-bind="$attrs" />
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'

import LeftQueueToast from '@/views/Queue/LeftQueueToast.vue'
import StudentDashboard from './StudentDashboard/index.vue'
import TeacherDashboard from './TeacherDashboard/index.vue'
import VolunteerDashboard from './VolunteerDashboard/index.vue'

defineOptions({ inheritAttrs: false })

const router = useRouter()
const { isVolunteer, isStudent, isTeacher } = storeToRefs(useUserStore())

onMounted(() => {
  if (isTeacher.value) {
    router.replace(`/dashboard/teacher`)
  }
})
</script>
