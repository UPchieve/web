<script lang="ts" setup>
import { computed, defineAsyncComponent, ref } from 'vue'
import { useUserStore } from '@/stores/user'
import NTHSPageLayout from '@/components/NTHS/NTHSPageLayout.vue'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'
const AmbassadorReferralModal = defineAsyncComponent(
  () => import('@/views/AmbassadorReferralModal.vue')
)

const userStore = useUserStore()
const firstName = computed(() => userStore.firstName)
const ambassadorReferralModalIsOpen = ref(false)

function closeAmbassadorReferralModal() {
  AnalyticsService.captureEvent(EVENTS.REFERRAL_MODAL_CLOSE)
  ambassadorReferralModalIsOpen.value = false
}
</script>

<template>
  <NTHSPageLayout>
    <p>
      Hey {{ firstName }}, uh-oh! Looks like you didn't create your NTHS chapter
      within 30 days.
    </p>

    <p>
      No worries if you got too busy. You can still earn volunteer hours and
      certifications as an UPchieve coach. Plus, you can become an UPchieve
      <a
        class="uc-link"
        href="#"
        v-ph:nths="'application_expired.ambassador'"
        @click.prevent="ambassadorReferralModalIsOpen = true"
        >ambassador</a
      >
      without having to run a whole chapter.
    </p>

    <p>
      Still want to lead?
      <RouterLink
        class="uc-link"
        to="/contact"
        v-ph:nths="'application_expired.message'"
        >Message us</RouterLink
      >
      to get help.
    </p>

    <AmbassadorReferralModal
      v-if="ambassadorReferralModalIsOpen"
      :closeModal="closeAmbassadorReferralModal"
    />
  </NTHSPageLayout>
</template>
