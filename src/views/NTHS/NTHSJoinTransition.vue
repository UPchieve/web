<script lang="ts" setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { secondsInMs } from '@/utils/time-utils'
import UserService from '@/services/UserService'
import { useRoute, useRouter } from 'vue-router'
import { useCelebrationsStore } from '@/stores/celebrations'
import ConfettiTransition from '@/components/ConfettiTransition.vue'
import { useNthsStore } from '@/stores/nths'
import { useUserStore } from '@/stores/user'
import NetworkService, { isNetworkError } from '@/services/NetworkService'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'

const router = useRouter()
const route = useRoute()
const celebrationsStore = useCelebrationsStore()
const nths = useNthsStore()
const userStore = useUserStore()

const targetMode = 'volunteer'
const isSwitchModePromiseResolved = ref<boolean>(false)
const isSwitchModePromiseRejected = ref<boolean>(false)
const readyToSwitch = ref<boolean>(false)
const timeoutIds: ReturnType<typeof setTimeout>[] = []
let isActive = true

onMounted(async () => {
  const pending = nths.pendingStudentInvite
  if (
    typeof route.query.inviteCode === 'string' &&
    !pending &&
    !userStore.hasVolunteerRole
  ) {
    await router.replace({
      path: `/join-team/${encodeURIComponent(route.query.inviteCode)}`,
    })
    return
  }
  if (
    pending &&
    pending.userId === userStore.user.id &&
    pending.inviteCode === route.query.inviteCode
  ) {
    try {
      if (pending.grade)
        await UserService.setProfile({ gradeLevel: pending.grade })
      if (!isActive) return
      const { groups } = await NetworkService.joinStudentToNTHSGroup(
        pending.inviteCode,
        pending.secondaryEmail
      )
      if (!isActive) {
        if (nths.pendingStudentInvite === pending)
          nths.pendingStudentInvite = null
        return
      }
      if (pending.secondaryEmail)
        userStore.addToUser({ proxyEmail: pending.secondaryEmail })
      nths.setNTHSGroups(groups)
      AnalyticsService.captureEvent(EVENTS.VOLUNTEER_JOINED_TEAM, {
        inviteCode: pending.inviteCode,
      })
      if (pending.hadDetails && pending.agreed) {
        nths.pendingInviteAgreement = {
          userId: pending.userId,
          inviteCode: pending.inviteCode,
        }
      }
      nths.pendingStudentInvite = null
    } catch (err) {
      if (!isActive) {
        if (nths.pendingStudentInvite === pending)
          nths.pendingStudentInvite = null
        return
      }
      const networkError = isNetworkError(err) ? err : undefined
      const expectedError =
        networkError?.status &&
        networkError.status >= 400 &&
        networkError.status < 500
      nths.pendingStudentInvite = {
        ...pending,
        error:
          (expectedError && networkError?.clientMessage) ||
          'Something went wrong. Please try again.',
        errorCode: expectedError ? networkError?.code : undefined,
      }
      await router.replace({
        path: `/join-team/${encodeURIComponent(pending.inviteCode)}`,
      })
      return
    }
  }
  if (!isActive) return
  celebrationsStore.celebrate()
  try {
    await UserService.switchActiveRole(targetMode)
    if (isActive) isSwitchModePromiseResolved.value = true
  } catch {
    if (isActive) isSwitchModePromiseRejected.value = true
  }
})

onUnmounted(() => {
  isActive = false
  timeoutIds.forEach(clearTimeout)
})

watch(
  [isSwitchModePromiseResolved, readyToSwitch],
  async ([isResolved, readyToSwitch]) => {
    if (isResolved && readyToSwitch) {
      const inviteCode = route.query.inviteCode
      await router.push(
        typeof inviteCode === 'string'
          ? {
              path: `/join-team/${encodeURIComponent(inviteCode)}`,
              query: { joined: '1' },
            }
          : '/groups'
      )
    }
  }
)

watch(isSwitchModePromiseRejected, async (isRejected) => {
  if (isRejected) {
    timeoutIds.push(
      setTimeout(async () => {
        await router.push('/dashboard')
      }, secondsInMs(3))
    )
  }
})
</script>

<template>
  <ConfettiTransition
    :failed="isSwitchModePromiseRejected"
    @ready="readyToSwitch = true"
  />
</template>
