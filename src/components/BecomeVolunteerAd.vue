<script setup lang="ts">
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import StudyImgFallback from '@/assets/study.png?url'
import StudyImg from '@/assets/study.avif?url'
import NthsLogo from '@/assets/nths/nths-upchieve-logo.png?url'
import BubbleSvg from '@/assets/bubble.svg'
import LargeButton from '@/components/LargeButton.vue'
import AnalyticsService from '@/services/AnalyticsService'
import UserService from '@/services/UserService'
import LoggerService from '@/services/LoggerService'
import { isNetworkError } from '@/services/NetworkService'
import { EVENTS } from '@/consts'
import { toastController } from '@ionic/vue'
import { useUserStore } from '@/stores/user'
import { useRouter } from 'vue-router'
import { computed, onMounted } from 'vue'

const userStore = useUserStore()
const router = useRouter()
const user = computed(() => userStore.user)
const hasVolunteerRole = computed(() => userStore.hasVolunteerRole)
const isHonorSocietyVariant = computed(
  () =>
    useFeatureFlagsStore().studentToVolunteerHoursPageVariant ===
    'honor-society'
)
const needsNthsGradeLevel = computed(
  () =>
    isHonorSocietyVariant.value &&
    !hasVolunteerRole.value &&
    !user.value.gradeLevel
)
onMounted(() => {
  AnalyticsService.captureEvent(
    isHonorSocietyVariant.value
      ? EVENTS.JOIN_HONOR_SOCIETY_SEEN
      : EVENTS.BECOME_VOLUNTEER_AD_SEEN
  )
})
const becomeAVolunteer = async () => {
  AnalyticsService.captureEvent(EVENTS.BECOME_VOLUNTEER_AD_CLICKED)
  try {
    if (isHonorSocietyVariant.value) {
      await UserService.firstTransitionToHonorSocietyCoachMode(router)
    } else {
      await UserService.firstTransitionToVolunteerMode(router)
    }
  } catch (e) {
    LoggerService.noticeError(
      e,
      `Failed to add or switch active role for user: ${user.value.id}`
    )
    const toast = await toastController.create({
      message:
        isNetworkError(e) && e.clientMessage
          ? e.clientMessage
          : 'Something went wrong. Please try again.',
      color: 'danger',
      duration: 5000,
      position: 'bottom',
    })
    await toast.present()
  }
}
const switchRole = async () => {
  try {
    await UserService.switchActiveRole('volunteer')
    await router.replace('/dashboard')
  } catch (err) {
    LoggerService.noticeError(
      (err instanceof Error ? err.message : null) ??
        'Error while switching account modes',
      { userId: user.value.id }
    )
  }
}

const addGradeLevel = async () => {
  await router.push('/profile')
}
</script>

<template>
  <div class="ad">
    <div class="copy">
      <template v-if="isHonorSocietyVariant">
        <img class="nths-logo" :src="NthsLogo" alt="NTHS logo" />
        <span class="title">Join the National Tutoring Honor Society</span>
        <p class="honor-society-description">
          Want to help other students learn while earning verified volunteer
          hours and building experience for college? Join NTHS with other high
          school students who want to help students succeed.
        </p>
        <ul class="benefits">
          <li>
            ✅ Stand out on your college apps with a national honor society 🎓
          </li>
          <li>✅ Earn verified volunteer hours</li>
          <li>✅ Become a Nationally Certified Tutor</li>
        </ul>
        <div v-if="needsNthsGradeLevel" class="grade-level-callout">
          <p class="grade-level-title">
            Set your grade to check your NTHS eligibility
          </p>
          <p class="grade-level-description">
            NTHS is for high school students.
          </p>
          <LargeButton
            class="grade-level-cta"
            variant="primary-blue"
            :show-arrow="false"
            @click="addGradeLevel"
          >
            Add grade
          </LargeButton>
        </div>
      </template>
      <template v-else>
        <span class="title">Earn Service Hours</span>
        <p>
          Did you know you could earn service hours by volunteering on UPchieve?
        </p>
        <p>✅ 100% flexible schedule</p>
        <p>✅ No experience required</p>
        <p>
          Choose over 30+ subjects to tutor including 6th Grade Math, Reading,
          Middle School Science, and more! Earn verified service hours and make
          a real impact in your downtime.
        </p>
      </template>
      <LargeButton
        v-if="hasVolunteerRole"
        class="cta"
        variant="primary-blue"
        :show-arrow="false"
        @click="switchRole"
      >
        Switch to Volunteer View
      </LargeButton>
      <LargeButton
        v-else-if="!needsNthsGradeLevel"
        class="cta"
        variant="primary-blue"
        :show-arrow="false"
        data-testid="become-volunteer-cta"
        @click="becomeAVolunteer"
        >{{ isHonorSocietyVariant ? 'Join NTHS' : 'Get Started' }}</LargeButton
      >
    </div>
    <div class="image">
      <picture>
        <source :srcset="StudyImg" />
        <img class="img" :src="StudyImgFallback" />
      </picture>
      <div class="bubble">
        <BubbleSvg />
        <span class="bubble-text">Good luck on your quiz! You got this 🎉</span>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.ad {
  display: grid;
  grid-template-columns: 50% 50%;
  max-width: 100%;
  border-radius: 20px;
  overflow: hidden;
  box-shadow: 0 0 40px 0 rgba(0, 0, 0, 0.04);
  position: relative;
  @include breakpoint-below('large') {
    grid-template-columns: 100%;
  }
}
.image {
  position: relative;
}
.copy {
  background-color: white;
  padding: 20px 12px 20px 32px;
  color: var(--Grey-scale-Soft-Black, #343440);
}

.title {
  display: block;
  font-size: 32px;
  font-weight: 500;
  line-height: 125%;
}

.nths-logo {
  display: block;
  width: min(100%, 300px);
  height: auto;
  margin-bottom: 12px;
}

.benefits {
  display: grid;
  gap: 8px;
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
}

.honor-society-description {
  margin: 16px 0 0;
}

.grade-level-callout {
  margin-top: 24px;
  padding: 20px;
  border: 1px solid $c-success-green;
  border-radius: 16px;
  background-color: lighten($c-success-green, 45%);
}

.grade-level-title {
  margin: 0;
  font-weight: 600;
}

.grade-level-description {
  margin: 8px 0 0;
}

.grade-level-cta {
  margin-top: 16px;
}

.cta {
  margin-top: 24px;
}

.bubble {
  position: absolute;
  right: 32px;
  top: 18%;
  z-index: 1;
  :deep(svg) {
    overflow: visible;
  }
}

.bubble-text {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: start;
  padding-top: 12px;
  justify-content: center;
  font-size: 12px;
  font-weight: 500;
}

.img {
  padding: 20px 32px 0 0;
  object-fit: cover;
  height: 100%;
  width: 100%;
  background-color: #f2fbf9;
}
</style>
