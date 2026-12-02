<template>
  <div
    v-if="
      (useNewSignUpFlow ||
        route.query.partner === 'great-schools' ||
        route.params.studentPartnerOrgKey === 'great-schools') &&
      userSelection === UserType.student
    "
    class="h-full"
  >
    <sign-up-forms :getPageDetails="getStudentPageDetails" />
  </div>
  <div v-else-if="userSelection === UserType.teacher" class="h-full">
    <sign-up-forms :getPageDetails="getTeacherPageDetails" />
  </div>
  <div v-else-if="userSelection === UserType.volunteer" class="h-full">
    <sign-up-forms :getPageDetails="getVolunteerPageDetails" />
  </div>
  <form-page-template v-else :formCardMaxWidth="'660px'">
    <div class="uc-form">
      <student-form v-if="userSelection === UserType.student" />

      <loader
        v-else-if="isCheckingReferral"
        class="uc-row justify-center"
      ></loader>
      <div v-else>
        <h1 class="uc-form-header">{{ welcomeMessage }}</h1>
        <p class="uc-form-text">
          We are a nonprofit that provides free, online tutoring and college
          counseling to eligible middle and high school students.
        </p>

        <div>
          <p class="uc-form-text bold">I want to sign up as a...</p>
          <div class="btn-card-container">
            <button
              v-if="!isDisableStudentSignupsEnabled"
              data-testid="studentCard"
              class="btn-card student"
              @click.prevent="selectStudent"
              type="button"
            >
              <div class="img-container">
                <student-avatar class="img"></student-avatar>
              </div>
              <p class="text">Student</p>
            </button>
            <button
              data-testid="volunteerCard"
              class="btn-card volunteer"
              @click.prevent="selectVolunteer"
              type="button"
            >
              <div class="img-container">
                <volunteer-avatar class="img"></volunteer-avatar>
              </div>
              <p class="text">Volunteer</p>
            </button>
            <button
              data-testid="teacherCard"
              class="btn-card teacher"
              @click.prevent="selectTeacher"
              type="button"
            >
              <div class="img-container">
                <teacher-avatar class="img"></teacher-avatar>
              </div>
              <p class="text">Teacher</p>
            </button>
          </div>
        </div>
        <p class="uc-form-text">
          Already have an account?
          <router-link class="uc-link" to="/login">Log In</router-link>
        </p>
        <p v-if="downtimeBannerMessage" class="downtime-msg">
          Note: {{ downtimeBannerMessage }}
        </p>
      </div>
    </div>
  </form-page-template>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'
import type { RouteParams } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { capitalize } from 'lodash-es'
import FormPageTemplate from '@/components/FormPageTemplate.vue'
import Loader from '@/components/Loader.vue'
import SignUpForms from './SignUpForms.vue'
import StudentForm from './StudentForm.vue'
import AnalyticsService from '@/services/AnalyticsService'
import NetworkService from '@/services/NetworkService'
import { UserType } from '@/services/SignUpService/types'
import { getPageDetails as getStudentPageDetails } from '@/services/SignUpService/StudentSignUpService'
import { getPageDetails as getTeacherPageDetails } from '@/services/SignUpService/TeacherSignUpService'
import { getPageDetails as getVolunteerPageDetails } from '@/services/SignUpService/VolunteerSignUpService'
import StudentAvatar from '@/assets/user_avatars/student-avatar.svg'
import VolunteerAvatar from '@/assets/user_avatars/volunteer-avatar.svg'
import TeacherAvatar from '@/assets/user_avatars/teacher-avatar.svg'
import { EVENTS } from '@/consts'
import type { UserByReferralCodePublic } from '@/contracts/auth'

const route = useRoute()
const router = useRouter()
const {
  useNewSignUpFlow,
  downtimeBannerMessage,
  isDisableStudentSignupsEnabled,
} = storeToRefs(useFeatureFlagsStore())

const userSelection = ref<UserType | null>(null)
const isCheckingReferral = ref(false)
const referredBy = ref<UserByReferralCodePublic | null>(null)

const welcomeMessage = computed(() => {
  if (referredBy.value?.firstName)
    return `${capitalize(referredBy.value.firstName)} invited you to UPchieve!`

  return 'Welcome to UPchieve!'
})

async function init() {
  const referralQuery = route.query.referral
  if (referralQuery) {
    const referralCode = String(referralQuery)
    isCheckingReferral.value = true

    try {
      const {
        data: { user },
      } = await NetworkService.getReferredBy(referralCode)
      if (!user) {
        AnalyticsService.captureEvent(
          EVENTS.USER_VISITED_INCORRECT_REFERRAL_LINK,
          {
            referralCode,
          }
        )
      } else {
        referredBy.value = user
        window.localStorage.setItem('upcReferredByCode', referralCode)
        AnalyticsService.captureEvent(EVENTS.USER_VISITED_REFERRAL_LINK, {
          referralCode,
        })
      }
    } finally {
      isCheckingReferral.value = false
    }
  }
  if (route.params.inviteCode) {
    localStorage.setItem('joinedTeamCode', String(route.params.inviteCode))
  }

  userSelectionFrom(route.params)
}

init()

onBeforeRouteUpdate((to) => {
  userSelectionFrom(to.params)
})

function userSelectionFrom(routeParams: RouteParams) {
  if (routeParams.userType === UserType.student)
    userSelection.value = UserType.student
  else if (routeParams.userType === UserType.volunteer)
    userSelection.value = UserType.volunteer
  else if (routeParams.userType === UserType.teacher)
    userSelection.value = UserType.teacher
  else userSelection.value = null
}

function selectVolunteer() {
  router.push('/sign-up/volunteer/account')
  userSelection.value = UserType.volunteer
}

function selectStudent() {
  router.push('/sign-up/student/eligibility')
  userSelection.value = UserType.student
}

function selectTeacher() {
  router.push('/sign-up/teacher/eligibility')
  userSelection.value = UserType.teacher
}
</script>

<style lang="scss" scoped>
.uc-form-header {
  display: block;
  font-size: 36px;
  text-align: center;
}

.uc-form-text {
  font-size: 16px;
  margin-top: 25px;
  text-align: center;

  &.bold {
    font-weight: 500;
  }
}

.btn-card-container {
  @include flex-container(row, space-evenly);
  margin: 40px 0;

  @include breakpoint-below('small') {
    @include flex-container(column, center, center);
    @include child-spacing(top, 15px);
    margin: 20px 0;
  }
}

.btn-card {
  @include flex-container(column, space-between);
  background: white;
  border: none;
  border-radius: 8px;
  box-shadow: 0px 4px 10px 0px rgba(0, 0, 0, 0.2);
  height: 160px;
  overflow: hidden;
  padding: 0;
  position: relative;
  top: 0;
  transition: top 0.2s ease-in-out;
  width: 170px;

  &:hover {
    top: -5px;
  }

  &.volunteer {
    .img-container {
      background: $c-volunteer;
    }
  }

  &.student {
    .img-container {
      background: $c-student;
    }
  }

  &.teacher {
    .img-container {
      background: $c-teacher;
    }
  }

  .img-container {
    flex-grow: 1;
    position: relative;
    width: 100%;

    .img {
      height: 100%;
      left: 0;
      position: absolute;
      top: 0;
      width: 100%;
    }
  }

  .text {
    background: white;
    font-size: 14px;
    font-weight: 500;
    padding: 10px;
    margin: 0;
    width: 100%;
  }
}

.downtime-msg {
  background-color: $c-warning-orange;
  border-radius: 8px;
  color: white;
  text-align: center;
  padding: 8px;
  margin-top: 16px;
}
</style>
