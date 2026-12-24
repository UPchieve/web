<script lang="ts" setup>
import { computed, onBeforeMount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useNthsStore } from '@/stores/nths'
import AnalyticsService from '@/services/AnalyticsService'
import AuthService, { getStatus } from '@/services/AuthService'
import FeatureFlagService from '@/services/FeatureFlagService'
import LoggerService from '@/services/LoggerService'
import NetworkService, {
  NetworkError,
  isNetworkError,
} from '@/services/NetworkService'
import { NTHS_CODE_OF_CONDUCT_URL } from '@/services/NTHSGroupService'
import FormEmail from '@/components/FormEmail.vue'
import GradeLevelSelect from '@/components/GradeLevelSelect.vue'
import FormErrors from '@/components/FormErrors.vue'
import FormInput from '@/components/FormInput.vue'
import Loader from '@/components/Loader.vue'
import useVuelidate from '@vuelidate/core'
import { EVENTS } from '@/consts'
import { isTargetEmailDomain } from '@/utils/secondary-email-modal-utils'
import nthsLogo from '@/assets/nths/nths-logo.svg?url'
import upchieveLogo from '@/assets/logos/header-logo-teal.svg?url'
import updog from '@/assets/updog-smiling.svg?url'
import collegeIcon from '@/assets/nths/benefit-college.svg?url'
import hoursIcon from '@/assets/nths/benefit-hours.svg?url'
import recognitionIcon from '@/assets/nths/benefit-recognition.svg?url'

const benefits = [
  {
    icon: collegeIcon,
    title: 'Stand out on college apps',
    description: 'Joining a chapter of a national movement is impressive',
  },
  {
    icon: hoursIcon,
    title: 'Volunteer hours',
    description: 'Earn verified volunteer hours from tutoring online',
  },
  {
    icon: recognitionIcon,
    title: 'National recognition',
    description: 'Signed, nationally recognized certificates for members',
  },
]

const userStore = useUserStore()
const nths = useNthsStore()
const $route = useRoute()
const $router = useRouter()

const authenticatedUserEmail = ref<string>(userStore.user?.email)
const verifyUser = ref<boolean>(!!authenticatedUserEmail.value)

const errorMessage = ref<string>('')
const email = ref<string | undefined>($route.query.email as string)
const referralCode = ref<string | undefined>($route.query.referral as string)
const inviteCode = ref<string | undefined>(
  ($route.params.inviteCode as string)?.toUpperCase()
)
const askForInviteCode = ref<boolean>(!inviteCode.value)
const isLoading = ref(true)
const membershipLoadError = ref(false)
const alreadyInChapter = ref(false)
const isFormerMember = ref(false)
const hasJoined = ref(false)
const conductAgreed = ref(false)
const agreedBeforeJoin = ref(false)
const showStudentDetails = ref(false)
const needsGrade = ref(false)
const needsSecondaryEmail = ref(false)
const selectedGrade = ref('')
const secondaryEmail = ref('')
const team = ref<{ name: string; closedAt?: string | null }>({ name: '' })
const isSignedIn = computed(() => !!userStore.user?.id)

watch(selectedGrade, () => {
  if (
    errorMessage.value === 'You must be in high school to join an NTHS chapter.'
  ) {
    errorMessage.value = ''
  }
})
watch(secondaryEmail, () => {
  if (
    errorMessage.value ===
    'Please enter a secondary email that is different from your account email.'
  ) {
    errorMessage.value = ''
  }
})

const v$ = useVuelidate()
const isDisabled = computed(() => {
  return v$.value.$error || !!v$.value.$silentErrors?.length
})

onBeforeMount(() => {
  FeatureFlagService.setPersonPropertiesForFlags({
    cohort: 'joining-nths-group',
  })
  void initializeInvite()
})

async function initializeInvite() {
  isLoading.value = true
  membershipLoadError.value = false
  alreadyInChapter.value = false

  // The router checks auth only on protected routes, so opening an invite link
  // directly arrives without the signed-in user.
  if (!userStore.user?.id) {
    try {
      const { authenticated } = await getStatus()
      if (authenticated) {
        await userStore.fetchUser()
        authenticatedUserEmail.value = userStore.user?.email
        verifyUser.value = !!authenticatedUserEmail.value
      }
    } catch (err) {
      LoggerService.noticeError(err)
    }
  }

  // ensure we have a user before making this call,
  // otherwise we get `Not Authorized` and are redirected to /login
  if (userStore.user.id && userStore.hasVolunteerRole) {
    try {
      await nths.refreshNTHSGroups()
    } catch (err) {
      LoggerService.noticeError(err, 'Failed to load NTHS chapter membership')
      membershipLoadError.value = true
      isLoading.value = false
      return
    }
  }
  if ($route.query.joined === '1' && inviteCode.value) {
    const joinedGroup = nths.NTHSGroups.find(
      (group) => group.groupInfo.inviteCode?.toUpperCase() === inviteCode.value
    )
    if (joinedGroup) {
      team.value.name = joinedGroup.groupInfo.name
      const pendingAgreement = nths.pendingInviteAgreement
      if (
        pendingAgreement &&
        pendingAgreement.userId === userStore.user.id &&
        pendingAgreement.inviteCode === inviteCode.value
      ) {
        agreedBeforeJoin.value = true
        conductAgreed.value = true
        nths.pendingInviteAgreement = null
      }
      hasJoined.value = true
      isLoading.value = false
      return
    }
  }
  if (nths.NTHSGroups.length) {
    alreadyInChapter.value = true
    isLoading.value = false
    return
  }

  if (inviteCode.value) {
    try {
      const results = await NetworkService.getNTHSGroupByCode(inviteCode.value)
      team.value = results.NTHSGroup
    } catch (err) {
      if (
        err instanceof NetworkError &&
        err.status !== undefined &&
        err.status >= 400 &&
        err.status < 500 &&
        err.serverMessage
      ) {
        errorMessage.value = err.serverMessage
      } else {
        errorMessage.value =
          'Something went wrong. Please refresh the page and try again.'
      }
      isLoading.value = false
      return
    }
  }
  const failedInvite = nths.pendingStudentInvite
  if (
    failedInvite?.error &&
    failedInvite.userId === userStore.user.id &&
    failedInvite.inviteCode === inviteCode.value
  ) {
    errorMessage.value = failedInvite.error
    selectedGrade.value = failedInvite.grade ?? ''
    secondaryEmail.value = failedInvite.secondaryEmail ?? ''
    needsGrade.value =
      !!failedInvite.grade || failedInvite.errorCode === 'NTHS_GRADE_REQUIRED'
    needsSecondaryEmail.value =
      !!failedInvite.secondaryEmail ||
      failedInvite.errorCode === 'NTHS_SECONDARY_EMAIL_REQUIRED'
    showStudentDetails.value =
      failedInvite.hadDetails || needsGrade.value || needsSecondaryEmail.value
    conductAgreed.value = failedInvite.agreed
    verifyUser.value = !showStudentDetails.value
    isFormerMember.value = failedInvite.errorCode === 'NTHS_FORMER_MEMBER'
    nths.pendingStudentInvite = null
  } else if ($route.query.joined === '1' && !team.value.closedAt) {
    errorMessage.value =
      "We couldn't confirm that you joined this chapter. Please try again."
  } else if (email.value && inviteCode.value && !team.value.closedAt) {
    await addVolunteerToTeam()
  }
  isLoading.value = false
}

function removeTeam() {
  askForInviteCode.value = true
  isFormerMember.value = false
  inviteCode.value = ''
  team.value = { name: '' }
  $router.replace('/join-team')
}

async function removeUser() {
  await AuthService.logout(
    {
      router: $router,
    },
    `/join-team/${inviteCode.value ?? ''}`
  )
  // Force reload page to avoid invalid CSRF token error.
  $router.go(0)
}

function confirmUser() {
  email.value = authenticatedUserEmail.value
  if (inviteCode.value) {
    void addVolunteerToTeam()
  } else {
    verifyUser.value = false
  }
}

function loginPath(
  data: Record<string, string>,
  extra: Record<string, string> = {}
) {
  const redirectUriParams = new URLSearchParams({
    redirect: `/join-team/${inviteCode.value}?${new URLSearchParams(data).toString()}`,
    ...extra,
  })
  return '/login?' + redirectUriParams.toString()
}

const closedLoginPath = computed(() =>
  loginPath({
    inviteCode: inviteCode.value as string,
    ...(referralCode.value ? { referral: referralCode.value } : {}),
  })
)

async function addVolunteerToTeam() {
  if (!email.value || !inviteCode.value) return
  if (isSignedIn.value && userStore.hasStudentRole) {
    if (!team.value.name) {
      isLoading.value = true
      errorMessage.value = ''
      try {
        inviteCode.value = inviteCode.value.trim().toUpperCase()
        team.value = (
          await NetworkService.getNTHSGroupByCode(inviteCode.value)
        ).NTHSGroup
        if (team.value.closedAt) return
        askForInviteCode.value = false
      } catch (err) {
        const networkError = isNetworkError(err) ? err : undefined
        errorMessage.value =
          networkError?.clientMessage ||
          'Something went wrong. Please try again.'
        return
      } finally {
        isLoading.value = false
      }
    }
    needsGrade.value = !userStore.user.gradeLevel
    needsSecondaryEmail.value =
      !userStore.user.proxyEmail && isTargetEmailDomain(userStore.user.email)
    if (needsGrade.value || needsSecondaryEmail.value) {
      showStudentDetails.value = true
      verifyUser.value = false
    } else {
      await joinStudent()
    }
    return
  }
  const volunteerEmail = email.value
  const teamInviteCode = inviteCode.value

  isLoading.value = true
  errorMessage.value = ''

  AnalyticsService.captureEvent(EVENTS.VOLUNTEER_CLICKED_JOIN_TEAM, {
    inviteCode: inviteCode.value,
  })

  try {
    const response = await NetworkService.joinVolunteerToNTHSGroup({
      email: email.value,
      inviteCode: inviteCode.value,
    })

    if ('groups' in response) {
      AnalyticsService.captureEvent(EVENTS.VOLUNTEER_JOINED_TEAM, {
        inviteCode: inviteCode.value,
      })
      nths.setNTHSGroups(response.groups)
      team.value.name = response.groups[0]?.groupInfo?.name || team.value.name
      if (userStore.isStudent) {
        await $router.push({
          path: '/nths/coach-transition',
          query: { inviteCode: teamInviteCode },
        })
        return
      }
      hasJoined.value = true
      return
    }

    const data = {
      email: volunteerEmail,
      inviteCode: teamInviteCode,
      ...(referralCode.value ? { referral: referralCode.value } : {}),
    }
    if (
      'isExistingVolunteer' in response &&
      (response.isExistingVolunteer || response.isExistingStudent)
    ) {
      AnalyticsService.captureEvent(
        EVENTS.VOLUNTEER_JOIN_TEAM_REDIRECT_TO_LOGIN,
        {
          inviteCode: inviteCode.value,
        }
      )
      $router.push(
        loginPath(data, {
          email: volunteerEmail,
          message: 'Sign in to finish joining your team!',
        })
      )
    } else {
      AnalyticsService.captureEvent(
        EVENTS.VOLUNTEER_JOIN_TEAM_REDIRECT_TO_SIGN_UP,
        {
          inviteCode: inviteCode.value,
        }
      )
      $router.push({
        name: 'SignupView',
        params: {
          userType: 'volunteer',
          step: 'account',
        },
        query: data,
      })
    }
  } catch (err) {
    const networkError = isNetworkError(err) ? err : undefined
    const status = networkError?.status ?? 0
    const is4xxError = status >= 400 && status < 500
    const serverMessage = networkError?.serverMessage
    if (networkError?.code === 'NTHS_FORMER_MEMBER') {
      isFormerMember.value = true
    } else if (is4xxError && serverMessage) {
      errorMessage.value = serverMessage
    } else {
      errorMessage.value =
        'Something went wrong. Please refresh the page and try again.'
    }
  } finally {
    isLoading.value = false
  }
}

async function joinStudent() {
  if (!inviteCode.value) return
  if (showStudentDetails.value && !conductAgreed.value) return
  errorMessage.value = ''
  if (
    needsGrade.value &&
    !['9th', '10th', '11th', '12th'].includes(selectedGrade.value)
  ) {
    errorMessage.value = 'You must be in high school to join an NTHS chapter.'
    return
  }
  if (
    needsSecondaryEmail.value &&
    secondaryEmail.value.trim().toLowerCase() ===
      userStore.user.email?.trim().toLowerCase()
  ) {
    errorMessage.value =
      'Please enter a secondary email that is different from your account email.'
    return
  }
  nths.pendingStudentInvite = {
    userId: userStore.user.id,
    inviteCode: inviteCode.value,
    grade: needsGrade.value ? selectedGrade.value : undefined,
    secondaryEmail: needsSecondaryEmail.value
      ? secondaryEmail.value
      : undefined,
    hadDetails: showStudentDetails.value,
    agreed: conductAgreed.value,
  }
  AnalyticsService.captureEvent(EVENTS.VOLUNTEER_CLICKED_JOIN_TEAM, {
    inviteCode: inviteCode.value,
  })
  await $router.push({
    path: '/nths/coach-transition',
    query: { inviteCode: inviteCode.value },
  })
}
</script>

<template>
  <div class="invite-page">
    <main class="invite-content">
      <div class="invite-brand">
        <img
          class="invite-seal"
          :src="nthsLogo"
          alt="National Tutoring Honor Society"
        />
        <div class="powered-by">
          POWERED BY <img :src="upchieveLogo" alt="UPchieve" />
        </div>
      </div>
      <div class="invite-main">
        <div class="invite-card-wrap">
          <img class="invite-updog" :src="updog" alt="" />
          <div class="invite-card">
            <loader v-if="isLoading" class="invite-loader" />
            <template v-else>
              <form-errors v-if="errorMessage" :errors="[errorMessage]" />

              <div v-if="membershipLoadError">
                <h1>We couldn't load your chapter</h1>
                <p class="mt-4">Please try again.</p>
                <button
                  type="button"
                  class="uc-form-button"
                  @click="initializeInvite"
                >
                  Try again
                </button>
              </div>
              <div v-else-if="alreadyInChapter">
                <h1>
                  You're already part of
                  {{ nths.NTHSGroups[0]?.groupInfo.name || 'an NTHS chapter' }}
                </h1>
                <p class="mt-4">
                  If you have questions, contact us at
                  <a href="mailto:nths@upchieve.org">nths@upchieve.org</a>.
                </p>
                <button
                  type="button"
                  class="uc-form-button"
                  @click="$router.push('/groups')"
                >
                  Go to chapter HQ
                </button>
              </div>
              <div v-else-if="hasJoined" class="joined-screen">
                <h1>You've joined {{ team.name }}</h1>
                <p>You can find NTHS any time in the sidebar.</p>
                <label v-if="!agreedBeforeJoin" class="conduct-agreement">
                  <input
                    v-model="conductAgreed"
                    type="checkbox"
                    data-testid="checkbox-code-of-conduct"
                  />
                  <span>
                    I agree to follow the NTHS
                    <a
                      :href="NTHS_CODE_OF_CONDUCT_URL"
                      target="_blank"
                      rel="noopener noreferrer"
                      >Code of Conduct</a
                    >.
                  </span>
                </label>
                <button
                  type="button"
                  class="uc-form-button"
                  :disabled="!conductAgreed"
                  data-testid="button-go-to-chapter-hq"
                  @click="$router.push('/groups')"
                >
                  Continue to NTHS HQ
                </button>
                <button
                  type="button"
                  class="joined-dashboard"
                  :disabled="!conductAgreed"
                  @click="$router.push('/dashboard')"
                >
                  Continue to your dashboard
                </button>
              </div>
              <div
                v-else-if="isFormerMember && !isLoading"
                data-testid="chapter-former-member"
              >
                <h1>You can't rejoin {{ team.name || 'this chapter' }}</h1>
                <p class="mt-4">
                  Members who leave a chapter or are removed from it can't join
                  it again. You can still join a different NTHS chapter with its
                  invite link.
                </p>
                <p class="mt-4">
                  You can still tutor and earn volunteer hours!
                </p>
                <button
                  type="button"
                  class="uc-form-button"
                  data-testid="button-go-to-dashboard"
                  v-ph:nths="'join_former_member.dashboard'"
                  @click="$router.push('/dashboard')"
                >
                  Tutoring dashboard
                </button>
                <p class="sub mt-3">
                  <a
                    class="uc-link"
                    data-testid="link-not-your-team"
                    v-ph:nths="'join_former_member.different_code'"
                    @click="removeTeam"
                    >Not your team? Enter a different code</a
                  >
                </p>
              </div>

              <div
                v-else-if="team.closedAt && !isLoading"
                data-testid="chapter-closed"
              >
                <h1>{{ team.name }} isn't accepting new members</h1>
                <p class="mt-4">
                  Thanks so much for your interest in {{ team.name }}.
                  Unfortunately, this chapter isn't accepting new members right
                  now.
                </p>
                <template v-if="isSignedIn">
                  <p class="mt-4">
                    Still interested in tutoring and earning volunteer hours?
                  </p>
                  <button
                    type="button"
                    class="uc-form-button"
                    data-testid="button-go-to-dashboard"
                    v-ph:nths="'join_closed.dashboard'"
                    @click="$router.push('/dashboard')"
                  >
                    Tutoring dashboard
                  </button>
                </template>
                <template v-else>
                  <p class="mt-4">
                    You can still earn volunteer hours by tutoring on UPchieve!
                  </p>
                  <p class="mt-2">✅ 100% flexible schedule</p>
                  <p>✅ No experience required</p>
                  <p class="mt-2">
                    Choose from 30+ subjects to tutor, including 6th Grade Math,
                    Reading, Middle School Science, and more. Earn verified
                    volunteer hours and make a real impact in your downtime.
                  </p>
                  <button
                    type="button"
                    class="uc-form-button"
                    data-testid="button-sign-up"
                    v-ph:nths="'join_closed.sign_up'"
                    @click="
                      $router.push({
                        path: '/sign-up/volunteer',
                        query: referralCode ? { referral: referralCode } : {},
                      })
                    "
                  >
                    Sign up as a coach
                  </button>
                  <p class="sub mt-3">
                    Already have an account?
                    <router-link
                      class="uc-link"
                      data-testid="link-log-in"
                      v-ph:nths="'join_closed.log_in'"
                      :to="closedLoginPath"
                      >Log in</router-link
                    >
                  </p>
                </template>
                <p class="sub mt-3">
                  <a
                    class="uc-link"
                    data-testid="link-not-your-team"
                    v-ph:nths="'join_closed.different_code'"
                    @click="removeTeam"
                    >Not your team? Enter a different code</a
                  >
                </p>
              </div>

              <template v-else>
                <h1>Join {{ team.name }}</h1>

                <div v-if="showStudentDetails && !isLoading">
                  <p class="mt-4">
                    Please complete your information to join this chapter.
                  </p>
                  <GradeLevelSelect
                    v-if="needsGrade"
                    v-model="selectedGrade"
                    class="mt-3"
                    label="Grade level"
                    placeholder="Select your grade"
                  />
                  <FormEmail
                    v-if="needsSecondaryEmail"
                    v-model="secondaryEmail"
                    class="mt-3"
                    name="secondaryEmail"
                    label="Personal email"
                    placeholder="Enter your personal email"
                  />
                  <p v-if="needsSecondaryEmail" class="secondary-email-help">
                    Add an email you can access outside of school so you don't
                    miss important NTHS updates.
                  </p>
                  <label class="conduct-agreement">
                    <input v-model="conductAgreed" type="checkbox" />
                    <span>
                      I agree to follow the NTHS
                      <a
                        :href="NTHS_CODE_OF_CONDUCT_URL"
                        target="_blank"
                        rel="noopener noreferrer"
                        >Code of Conduct</a
                      >.
                    </span>
                  </label>
                  <button
                    type="button"
                    class="uc-form-button"
                    :disabled="
                      isDisabled ||
                      !conductAgreed ||
                      (needsGrade && !selectedGrade) ||
                      (needsSecondaryEmail && !secondaryEmail)
                    "
                    @click="joinStudent"
                  >
                    Continue
                  </button>
                </div>
                <div v-else-if="verifyUser && !isLoading" class="center">
                  <p class="mt-4">This device is currently logged in as:</p>
                  <p class="bold">{{ authenticatedUserEmail }}</p>
                  <p class="mt-3">If this is you, press continue.</p>
                  <p class="mt-3">
                    <a class="mt-3 uc-link" @click="removeUser"
                      >I don't recognize this account.</a
                    >
                  </p>
                  <button
                    type="button"
                    class="uc-form-button"
                    data-testid="button-confirm-account"
                    @click="confirmUser"
                  >
                    Continue
                  </button>
                </div>

                <div v-else-if="!isLoading">
                  <FormInput
                    v-if="askForInviteCode"
                    class="mt-3"
                    v-model="inviteCode"
                    name="inviteCode"
                    label="Team Code"
                    placeholder="Team Code"
                    :blur-event="EVENTS.VOLUNTEER_ENTERED_TEAM_CODE"
                    :is-required="askForInviteCode"
                    testid="input-class-code"
                  />
                  <div v-else class="uc-row mt-2">
                    <p class="sub" data-testid="text-team-code">
                      Team code: <span class="bold">{{ inviteCode }}</span>
                    </p>
                    <a
                      class="uc-link ml-4"
                      data-testid="link-not-your-team"
                      @click="removeTeam"
                      >Not your team?</a
                    >
                  </div>

                  <FormEmail
                    v-if="!authenticatedUserEmail"
                    class="mt-3"
                    v-model="email"
                    :blur-event="EVENTS.VOLUNTEER_ENTERED_EMAIL_ON_JOIN_TEAM"
                    testid="input-email"
                  />

                  <button
                    class="uc-form-button"
                    type="submit"
                    @click="addVolunteerToTeam"
                    :disabled="isDisabled"
                    data-testid="button-submit"
                  >
                    Continue
                  </button>
                </div>
              </template>
            </template>
          </div>
        </div>
        <div
          v-if="
            !hasJoined && !alreadyInChapter && !isFormerMember && !team.closedAt
          "
          class="invite-benefits"
        >
          <div
            v-for="benefit in benefits"
            :key="benefit.title"
            class="invite-benefit"
          >
            <img :src="benefit.icon" alt="" />
            <strong>{{ benefit.title }}</strong>
            <p>{{ benefit.description }}</p>
          </div>
        </div>
      </div>
    </main>
    <nav class="invite-footer" aria-label="More information">
      <router-link to="/contact">Contact Us</router-link>
      <a
        href="https://upchieve.org/legal"
        target="_blank"
        rel="noopener noreferrer"
        >Legal Policy</a
      >
      <a href="https://upchieve.org/" target="_blank" rel="noopener noreferrer"
        >Our Website</a
      >
    </nav>
  </div>
</template>

<style lang="scss" scoped>
.invite-page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background-color: #eef3f2;
  background-image: radial-gradient(#dce5e4 0.7px, transparent 0.7px);
  background-size: 20px 20px;
}

.invite-content {
  flex: 1;
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-items: center;
  gap: 64px;
  width: min(100%, 1150px);
  margin: 0 auto;
  padding: 100px 40px;
}

.invite-brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 22px;
}

.invite-seal {
  width: min(260px, 70%);
}
.powered-by {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #0b2948;
  font-size: 12px;
}
.powered-by img {
  width: 115px;
}
.invite-main {
  width: 100%;
  max-width: 510px;
}
.invite-card-wrap {
  position: relative;
  padding-top: 35px;
}
.invite-updog {
  position: absolute;
  width: 110px;
  height: 75px;
  object-fit: contain;
  right: 38px;
  top: -23px;
}
.invite-card {
  position: relative;
  padding: 24px;
  border: 1px solid #e0e5ea;
  border-radius: 16px;
  background: #fff;
}
.invite-loader {
  min-height: 150px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.invite-card h1 {
  font-size: 1.6rem;
  line-height: 1.25;
  margin: 0;
  color: #30313d;
}
.invite-card p {
  color: #343440;
  margin-bottom: 0;
}
.invite-card p.sub {
  color: #666f7d;
}
.invite-card .uc-form-button {
  margin-top: 24px;
  width: 100%;
}

.joined-screen {
  text-align: center;
}
.joined-screen > p {
  margin-top: 12px;
}
.conduct-agreement {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  margin-top: 24px;
  text-align: left;
}
.conduct-agreement input {
  flex: none;
  margin-top: 4px;
}
.invite-card p.secondary-email-help {
  margin-top: 8px;
  color: #666f7d;
  font-size: 14px;
}
.joined-dashboard {
  display: block;
  width: 100%;
  margin-top: 16px;
  border: 0;
  background: transparent;
  color: #1955cf;
}
.joined-dashboard:disabled {
  color: #8c929c;
}
.invite-benefits {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-top: 24px;
}
.invite-benefit {
  padding: 16px;
  border: 1px solid #e0e5ea;
  border-radius: 6px;
  background: #fff;
  font-size: 12px;
}
.invite-benefit img {
  display: block;
  width: 24px;
  height: 24px;
  margin-bottom: 10px;
}
.invite-benefit strong {
  display: block;
  line-height: 1.3;
}
.invite-benefit p {
  margin: 8px 0 0;
  color: #666f7d;
  line-height: 1.4;
}
.invite-footer {
  display: flex;
  justify-content: space-around;
  gap: 16px;
  padding: 18px 24px;
  border-top: 1px solid #dce1e3;
  background: #f7f7f7;
}
.invite-footer a {
  color: #666f7d;
  font-size: 10px;
  text-transform: uppercase;
}

@media (max-width: 900px) {
  .invite-content {
    display: flex;
    flex-direction: column;
    gap: 20px;
    padding: 24px 20px 60px;
  }
  .invite-brand {
    display: contents;
  }
  .powered-by {
    order: 1;
  }
  .invite-seal {
    width: 96px;
  }
  .invite-main {
    display: flex;
    flex-direction: column;
    max-width: 510px;
  }
  .invite-benefits {
    order: -1;
    grid-template-columns: 1fr;
    gap: 8px;
    margin-top: 0;
  }
  .invite-benefit {
    display: grid;
    grid-template-columns: 24px 1fr;
    column-gap: 12px;
    padding: 10px 12px;
  }
  .invite-benefit img {
    grid-row: span 2;
    margin-bottom: 0;
  }
  .invite-benefit p {
    margin-top: 2px;
  }
}
</style>
