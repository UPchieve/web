<template>
  <LeftQueueToast />
  <volunteer-dashboard v-if="isVolunteer" v-bind="$attrs" />
  <student-dashboard v-else-if="isStudent" v-bind="$attrs" />
  <teacher-dashboard v-else-if="isTeacher" v-bind="$attrs" />
</template>

<script>
import { mapState as mapPiniaState } from 'pinia'
import { useUserStore } from '@/stores/user'

import LeftQueueToast from './LeftQueueToast.vue'
import StudentDashboard from './StudentDashboard/index.vue'
import TeacherDashboard from './TeacherDashboard/index.vue'
import VolunteerDashboard from './VolunteerDashboard/index.vue'

export default {
  name: 'dashboard-view',
  inheritAttrs: false,
  components: {
    LeftQueueToast,
    VolunteerDashboard,
    StudentDashboard,
    TeacherDashboard,
  },
  computed: {
    ...mapPiniaState(useUserStore, [
      'user',
      'isAuthenticated',
      'isVolunteer',
      'isStudent',
      'isTeacher',
    ]),
  },
  mounted() {
    if (this.isTeacher) {
      this.$router.replace(`/dashboard/teacher`)
    }
  },
}
</script>
