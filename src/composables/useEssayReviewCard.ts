import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import SquareTextIcon from '@/assets/square-text-icon.svg?component'
import type { ActionListItem } from '@/components/TaskCard.vue'
import { EVENTS } from '@/consts'
import AnalyticsService from '@/services/AnalyticsService'
import NetworkService from '@/services/NetworkService'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useUserStore } from '@/stores/user'
import { plural } from '@/utils/plural'

export function useEssayReviewCard() {
  const router = useRouter()
  const { user } = storeToRefs(useUserStore())
  const { isVolunteerAsyncEssayReviewEnabled } = storeToRefs(
    useFeatureFlagsStore()
  )

  const pendingSubmissionCount = ref<number | null>(null)
  const essayReviewCardImpressionTracked = ref(false)

  const shouldShowEssayReviewCard = computed<boolean>(
    () =>
      !!(
        user.value.isApproved &&
        user.value.isOnboarded &&
        user.value.banType !== 'complete' &&
        user.value.banType !== 'shadow' &&
        isVolunteerAsyncEssayReviewEnabled.value &&
        user.value.subjects?.some((subject: string) =>
          ['applicationEssays', 'collegeList'].includes(subject)
        )
      )
  )

  const essayReviewActions = computed<ActionListItem[]>(() => {
    const count = pendingSubmissionCount.value
    const title =
      count === null
        ? 'See submissions awaiting review'
        : `${count} ${plural(count, 'submission')} awaiting review`

    return [
      {
        title,
        subtitle: 'Open review list',
        // Essay review is recurring, so this action never becomes complete
        status: 'not-started',
        onClick: openEssayReviews,
        icon: SquareTextIcon,
      },
    ]
  })

  async function loadPendingAsyncReviewCount() {
    try {
      const response = await NetworkService.getPendingAsyncReviewCount()
      pendingSubmissionCount.value = response.data.count
    } catch {
      // Keep the default card copy if the count cannot be loaded
    }
  }

  function openEssayReviews() {
    AnalyticsService.captureEvent(
      EVENTS.VOLUNTEER_ASYNC_ESSAY_REVIEW_DASHBOARD_CTA_CLICKED
    )
    router.push('/volunteer/essay-reviews')
  }

  watch(
    shouldShowEssayReviewCard,
    (isVisible) => {
      if (isVisible && pendingSubmissionCount.value === null) {
        loadPendingAsyncReviewCount()
      }

      if (isVisible && !essayReviewCardImpressionTracked.value) {
        essayReviewCardImpressionTracked.value = true
        AnalyticsService.captureEvent(
          EVENTS.VOLUNTEER_ASYNC_ESSAY_REVIEW_DASHBOARD_CARD_VIEWED
        )
      }
    },
    { immediate: true }
  )

  return { shouldShowEssayReviewCard, essayReviewActions }
}
