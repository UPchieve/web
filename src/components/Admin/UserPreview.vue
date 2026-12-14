<template>
  <router-link :to="`/admin/users/${user.id}`" class="user-preview">
    <div class="user-preview__left">
      <component class="user-preview__icon" :is="userIcon" />
    </div>
    <div class="user-preview__middle">
      <div class="user-preview__title">
        {{ user.firstname }}
      </div>
      <div class="user-preview__subtitle">joined {{ userSince }}</div>
    </div>
    <div class="user-preview__right">
      <div>{{ sessions }}</div>
    </div>
  </router-link>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { AdminSessionUserPublic } from '@upchieve/api-contracts/sessions'
import { dayjs } from '@/utils/time-utils'
import StudentIcon from '@/assets/user_avatars/student-icon.svg'
import VolunteerIcon from '@/assets/user_avatars/volunteer-icon.svg'
import {
  isVolunteerUserType,
  isStudentUserType,
  isTeacherUserType,
} from '@/utils/user-type'
import { plural } from '@/utils/plural'

type PreviewUser = Pick<
  AdminSessionUserPublic,
  'id' | 'firstname' | 'createdAt' | 'pastSessions'
> & { userType?: string }

const props = defineProps<{
  user: PreviewUser
}>()

const userType = computed(() => props.user.userType ?? '')

const userIcon = computed(() => {
  if (isVolunteerUserType(userType.value)) {
    return VolunteerIcon
  } else if (isStudentUserType(userType.value)) {
    return StudentIcon
  } else if (isTeacherUserType(userType.value)) {
    // TODO: TEACHER PROFILES.
    return VolunteerIcon
  }
  return ''
})

const userSince = computed(() => dayjs(props.user.createdAt).fromNow())

const sessions = computed(() => {
  const count = props.user.pastSessions ? props.user.pastSessions.length : 0
  return `${count} ${plural(count, 'session')}`
})
</script>

<style lang="scss" scoped>
.user-preview {
  display: flex;
  flex-direction: row;
  min-width: 300px;
  width: 100%;
  max-width: 400px;
  background: #fff;
  justify-content: space-between;
  align-items: center;
  padding: 10px;
  border-radius: 4px;
  font-size: 14px;
  color: $c-soft-black;
  text-decoration: none;

  &:hover {
    cursor: pointer;
    background: #f9f9f9;
    text-decoration: none;
  }

  &__left {
    flex-shrink: 1;
    margin: 0 14px 0 5px;
  }

  &__middle {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    flex-grow: 1;
  }

  &__title {
    font-weight: 600;
  }

  &__subtitle {
    font-size: 13px;
    color: $c-secondary-grey;
  }

  &__right {
    margin-right: 5px;
  }
}
</style>
