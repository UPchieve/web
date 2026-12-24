<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useUserStore } from '@/stores/user'
import { RouterView, useRoute, useRouter } from 'vue-router'
import { useDocumentVisibility } from '@vueuse/core'
import LargeButton from '@/components/LargeButton.vue'
import Callout from '@/components/Callout.vue'
import DocumentTitle from '@/components/DocumentTitle.vue'
import ChapterHeader from '@/components/NTHS/HQ/ChapterHeader.vue'
import OrientationWelcome from '@/components/NTHS/HQ/OrientationWelcome.vue'
import OrientationFlow from '@/components/NTHS/Orientation/OrientationFlow.vue'
import { clearOrientationProgress } from '@/components/NTHS/Orientation/orientationProgress'
import RenewalBanner from '@/components/NTHS/Renewal/RenewalBanner.vue'
import LoggerService from '@/services/LoggerService'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'
import NetworkService from '@/services/NetworkService'
import Spinner from '@/components/Spinner.vue'
import { useChapterContext } from '@/composables/useChapterContext'
import { provideChapterImpact } from '@/composables/useChapterImpact'
import { renewalWarningLine } from '@/services/NTHSRenewalService'
import {
  NTHS_TAB_LABELS,
  resolveNthsRoute,
} from '@/views/NTHS/nths-route-helpers'
import { useNthsStore } from '@/stores/nths'
import { useVolunteerStore } from '@/stores/volunteer'

const userStore = useUserStore()
const nths = useNthsStore()
const volunteer = useVolunteerStore()
const router = useRouter()
const route = useRoute()
const orientationStarted = computed(() => route.name === 'NTHSOrientationView')
const orientationReturnPath = computed(() =>
  route.query.from === 'resources' ? '/groups/resources' : '/groups/home'
)

function startOrientation() {
  return router.push({
    name: 'NTHSOrientationView',
    query: route.path === '/groups/resources' ? { from: 'resources' } : {},
  })
}

function leaveOrientation() {
  return router.replace(orientationReturnPath.value)
}
const chapterHq = ref<HTMLElement | null>(null)
watch(orientationStarted, async (started, wasStarted) => {
  if (started || !wasStarted) return
  await nextTick()
  chapterHq.value?.scrollTo({ top: 0 })
  chapterHq.value
    ?.querySelector<HTMLElement>('#orientation-title, .content h1')
    ?.focus({ preventScroll: true })
})
const savingOrientation = ref(false)
const orientationSaveError = ref(false)
const {
  group,
  referralCode,
  leaveChapter: onLeaveChapter,
} = useChapterContext()
const isGroupAdmin = computed(() => nths.hasAdminRole)
const orientationStatus = computed<
  'loading' | 'incomplete' | 'complete' | 'error'
>(() => {
  const groupId = group.value?.groupInfo?.id
  const state = groupId ? nths.NTHSGroupActions[groupId] : undefined
  if (!state || state.status === 'loading') return 'loading'
  if (state.status === 'error') return 'error'
  return state.actions.some(
    (action) => action.actionName === 'ATTENDED ORIENTATION'
  )
    ? 'complete'
    : 'incomplete'
})

const hidePageContentReason = computed(function ():
  | 'not ready to tutor'
  | 'no occupation'
  | 'not in high school'
  | undefined {
  // Hide page content that could contain member information, such as first names,
  // until the user has confirmed they are a high school student, and (for
  // non-admins) is onboarded and approved.
  if (!userStore.isVolunteerInHighSchool) {
    return userStore.user.occupation?.length
      ? 'not in high school'
      : 'no occupation'
  }
  if (isGroupAdmin.value) return

  if (volunteer.isOnboardedAndApproved) return
  return 'not ready to tutor'
})

const documentTitle = computed(() => {
  const tab = (NTHS_TAB_LABELS as Record<string, string>)[
    router.currentRoute.value.path
  ]
  return tab ? `${tab} | Chapter HQ` : 'Chapter HQ'
})

const chapterName = computed(
  () => group.value?.groupInfo?.name ?? 'your chapter'
)

const renewalLine = computed(() =>
  group.value?.renewal ? renewalWarningLine(group.value.renewal) : undefined
)

const hidePageContentMessage = computed(() => {
  switch (hidePageContentReason.value) {
    case 'not ready to tutor':
      return `Finish your screening and Volunteer Checklist tasks on the dashboard to see your NTHS chapter details.`
    case 'no occupation':
      return `We don't have your occupation on file yet. National Tutoring Honor Society is for high school students, so add your background info to see ${chapterName.value}. Not in high school? You can leave the chapter and keep coaching with UPchieve.`
    default:
      return `Your profile says you're not in high school. National Tutoring Honor Society is for current high school students, so ${chapterName.value} is unavailable for now. In high school? Update your profile. If not, you can leave the chapter and keep coaching with UPchieve.`
  }
})

const profileAction = computed(() =>
  hidePageContentReason.value === 'no occupation'
    ? {
        label: 'Add background info',
        path: '/background-information',
        phLabel: 'add_background_info',
      }
    : { label: 'Update profile', path: '/profile', phLabel: 'update_profile' }
)

function goToDashboard() {
  router.push('/dashboard')
}

async function loadOrientationStatus(groupId: string) {
  try {
    await nths.fetchNTHSGroupActions(groupId)
    if (
      group.value?.groupInfo?.id === groupId &&
      orientationStatus.value === 'complete' &&
      userStore.user.id
    ) {
      clearOrientationProgress(groupId, userStore.user.id)
    }
  } catch (error) {
    if (group.value?.groupInfo?.id === groupId) {
      LoggerService.noticeError(error, 'Could not load orientation status')
    }
  }
}

watch(
  () => group.value?.groupInfo?.id,
  (groupId) => {
    if (groupId) void loadOrientationStatus(groupId)
  },
  { immediate: true }
)

async function finishOrientation() {
  const groupId = group.value?.groupInfo?.id
  if (!groupId || savingOrientation.value) return
  if (orientationStatus.value === 'complete') {
    AnalyticsService.captureEvent(EVENTS.NTHS_ORIENTATION_STEP_COMPLETED, {
      step: 6,
      chapterId: groupId,
      replay: true,
    })
    await leaveOrientation()
    return
  }
  savingOrientation.value = true
  orientationSaveError.value = false
  try {
    const { action } = await NetworkService.createActionForNTHSGroup(
      groupId,
      'ATTENDED ORIENTATION'
    )
    if (group.value?.groupInfo?.id !== groupId) return
    AnalyticsService.captureEvent(EVENTS.NTHS_ORIENTATION_STEP_COMPLETED, {
      step: 6,
      chapterId: groupId,
      replay: false,
    })
    if (userStore.user.id) {
      clearOrientationProgress(groupId, userStore.user.id)
    }
    nths.addNTHSGroupAction(groupId, action)
    await router.replace('/groups/home')
  } catch (error) {
    LoggerService.noticeError(error, 'Could not save orientation completion')
    orientationSaveError.value = true
  } finally {
    savingOrientation.value = false
  }
}

let isUnmounted = false
onBeforeUnmount(() => {
  isUnmounted = true
})

// loadNTHSData skips the fetch once groups are loaded, so renewal prompts
// would otherwise stay as they were when the coach first opened Chapter HQ.
async function refreshNTHSData(): Promise<void> {
  try {
    const groups = await nths.refreshNTHSGroups()
    // The /groups route guard runs only on entry, so a coach removed mid-visit is moved here.
    if (!groups.length) {
      const redirect = await resolveNthsRoute(
        'group',
        router.currentRoute.value
      )
      if (redirect && !isUnmounted) {
        await router.replace(redirect)
      }
    }
  } catch (err) {
    LoggerService.noticeError(err, 'Could not refresh NTHS data')
  }
}

const { impact, load: loadImpact } = provideChapterImpact()

function loadHeaderImpact() {
  const groupId = group.value?.groupInfo?.id
  if (!groupId || hidePageContentReason.value) return
  void loadImpact(groupId)
}
watch(
  [() => group.value?.groupInfo?.id, hidePageContentReason],
  loadHeaderImpact,
  { immediate: true }
)

onMounted(() => {
  void refreshNTHSData()
})

watch(
  () => router.currentRoute.value.path,
  () => {
    void refreshNTHSData()
    loadHeaderImpact()
  }
)

// The renewal countdown reads today's date, which nothing reactive changes in
// a tab left open overnight.
watch(useDocumentVisibility(), (visibility) => {
  if (visibility === 'visible') {
    void refreshNTHSData()
  }
})
</script>

<template>
  <div ref="chapterHq" class="chapter-hq">
    <DocumentTitle :title="documentTitle" />
    <ChapterHeader
      :name="group?.groupInfo?.name"
      :isGroupAdmin="isGroupAdmin"
      :gated="
        !!hidePageContentReason ||
        orientationStatus !== 'complete' ||
        orientationStarted
      "
      :orientation-pending="
        orientationStatus === 'incomplete' && !hidePageContentReason
      "
      :orientation-active="orientationStarted && !hidePageContentReason"
      :impact="impact"
      :inviteCode="group?.groupInfo?.inviteCode"
      :referralCode="referralCode"
    />

    <div class="content">
      <div
        v-if="hidePageContentReason"
        class="hide-content-container"
        data-testid="hide-page-content"
      >
        <Callout variant="warning">
          <template v-slot:content>
            <div class="callout-content">
              <p
                v-if="renewalLine"
                class="warning-line"
                data-testid="renewal-warning-line"
              >
                {{ renewalLine }}
              </p>
              {{ hidePageContentMessage }}
              <LargeButton
                v-if="hidePageContentReason === 'not ready to tutor'"
                variant="primary-blue"
                :showArrow="false"
                v-ph:nthshq="'go_to_dashboard'"
                @click="goToDashboard"
              >
                Continue Onboarding
              </LargeButton>
              <template v-else>
                <LargeButton
                  variant="primary-blue"
                  :showArrow="false"
                  v-ph:nthshq="profileAction.phLabel"
                  @click="router.push(profileAction.path)"
                >
                  {{ profileAction.label }}
                </LargeButton>
                <LargeButton
                  variant="secondary"
                  :showArrow="false"
                  data-testid="hide-page-content-leave"
                  v-ph:nthshq="'leave_chapter'"
                  @click="onLeaveChapter"
                >
                  Leave chapter
                </LargeButton>
              </template>
            </div>
          </template>
        </Callout>
      </div>
      <OrientationFlow
        v-else-if="
          orientationStarted &&
          (orientationStatus === 'complete' ||
            (orientationStatus === 'incomplete' && isGroupAdmin))
        "
        @back="leaveOrientation"
        @finish="finishOrientation"
        :chapter-id="group?.groupInfo?.id"
        :replay="orientationStatus === 'complete'"
        :progress-group-id="
          orientationStatus === 'incomplete' ? group?.groupInfo?.id : undefined
        "
        :progress-user-id="
          orientationStatus === 'incomplete' ? userStore.user.id : undefined
        "
        :saving="savingOrientation"
        :save-error="orientationSaveError"
      />
      <Spinner v-else-if="orientationStatus === 'loading'" />
      <div v-else-if="orientationStatus === 'error'" role="alert">
        <p>
          We couldn't load your chapter's orientation status. Please try again.
        </p>
        <LargeButton
          variant="secondary"
          :showArrow="false"
          @click="
            group?.groupInfo?.id && loadOrientationStatus(group.groupInfo.id)
          "
          >Try again</LargeButton
        >
      </div>
      <p v-else-if="orientationStatus === 'incomplete' && !isGroupAdmin">
        Your chapter president needs to complete orientation before Chapter HQ
        is available.
      </p>
      <OrientationWelcome
        v-else-if="orientationStatus === 'incomplete'"
        @start="startOrientation"
      />
      <template v-else>
        <RenewalBanner
          v-if="group?.groupInfo?.id"
          :groupId="group.groupInfo.id"
        />
        <RouterView v-slot="{ Component }">
          <KeepAlive>
            <component
              :is="Component"
              v-if="route.name === 'NTHSHomeView'"
              @replay-orientation="startOrientation"
            />
          </KeepAlive>
          <component
            :is="Component"
            v-if="route.name !== 'NTHSHomeView'"
            @replay-orientation="startOrientation"
          />
        </RouterView>
      </template>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.chapter-hq {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: auto;
  background: $c-background-grey;
  color: $c-soft-black;
  text-align: left;
}
.content {
  flex: 1;
  min-width: 0;
  padding: clamp(20px, 3vw, 30px) clamp(16px, 4vw, 36px) 40px;
}
.hide-content-container {
  width: 80%;

  @include breakpoint-below('medium') {
    width: 100%;
  }
}
.warning-line {
  margin: 0 0 12px;
}
.callout-content {
  display: flex;
  flex-direction: column;
  gap: 24px;
  align-items: center;
  padding-bottom: 8px;
}
</style>
