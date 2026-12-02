<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useStore } from 'vuex'
import { useAppStore } from '@/stores/app'
import { useProductFlagsStore } from '@/stores/product-flags'
import useVuelidate from '@vuelidate/core'
import { useRouter } from 'vue-router'
import { EVENTS, VERIFICATION_METHOD, VERIFICATION_TYPE } from '@/consts'
import CrossIcon from '@/assets/cross.svg'
import UpdogStarIcon from '@/assets/updog-star.svg'
import LargeButton from '@/components/LargeButton.vue'
import Modal from '@/components/Modal.vue'
import FormEmail from '@/components/FormEmail.vue'
import RecaptchaCaption from '@/components/recaptcha/RecaptchaCaption.vue'
import VerificationForm from '@/components/Verification/VerificationForm.vue'
import { useStepper } from '@/composables/useStepper'
import AnalyticsService from '@/services/AnalyticsService'
import FeatureFlagService from '@/services/FeatureFlagService'
import NetworkService from '@/services/NetworkService'

type ModalView = 'intro' | 'email-verify' | ''

const props = defineProps({
  closeModal: {
    type: Function,
    required: true,
  },
  impactStudyCampaignId: {
    type: String,
    required: true,
  },
})

const store = useStore()
const appStore = useAppStore()
const $router = useRouter()
const v$ = useVuelidate()

const totalSteps = ref<number>(2)
const { currentStep, nextStep, goToStep } = useStepper(totalSteps)

const modalView = ref<ModalView>('')
const error = ref('')
const onMountError = ref('')
const emailToVerify = ref('')
const verificationType = ref<VERIFICATION_TYPE>()

const user = computed(() => store.state.user.user)
const productFlagsStore = useProductFlagsStore()
const productFlags = computed(() => productFlagsStore.flags)
const mobileMode = computed(() => appStore.mobileMode)
const impactStudyCampaign = computed(
  () =>
    productFlags.value.impactStudyCampaigns?.[props.impactStudyCampaignId] ??
    undefined
)
const surveyRewardAmount = computed(() =>
  impactStudyCampaign.value ? impactStudyCampaign.value.rewardAmount : 0
)
const verificationTarget = computed(() => ({
  sendTo: emailToVerify.value,
  verificationMethod: VERIFICATION_METHOD.EMAIL,
  verificationType: verificationType.value,
}))
const isValidInput = computed(
  () => !v$.value.$error && !v$.value.$silentErrors?.length
)

const isEmailNeeded = computed(() => {
  return (
    (user.value.isSchoolPartner && !user.value.proxyEmail) ||
    (!user.value.email && !user.value.verifiedEmail)
  )
})

function handleClose() {
  AnalyticsService.captureEvent(EVENTS.STUDENT_IMPACT_STUDY_SURVEY_MODAL_CLOSED)
  props.closeModal()
}

function handleSendCode() {
  error.value = ''
  if (!isValidInput.value) return

  AnalyticsService.captureEvent(EVENTS.USER_CLICKED_SEND_VERIFICATION_CODE, {
    verificationMethod: VERIFICATION_METHOD.EMAIL,
  })
  // VerificationForm sends the code once it mounts on the next step.
  nextStep()
}

function handleSendFailed(sendError: string) {
  error.value = sendError
  goToStep(1)
}

async function handleVerified({ sendTo }: { sendTo: string }) {
  await store.dispatch(
    'user/addToUser',
    verificationType.value === VERIFICATION_TYPE.EMAIL_FOR_PROXY_EMAIL
      ? { proxyEmail: sendTo }
      : { email: sendTo, emailVerified: true }
  )
  await goToSurveyPage()
}

function handleViewFromIntroView() {
  if (user.value.isSchoolPartner && !user.value.proxyEmail) {
    modalView.value = 'email-verify'
    verificationType.value = VERIFICATION_TYPE.EMAIL_FOR_PROXY_EMAIL
  } else if (!user.value.email && !user.value.verifiedEmail) {
    // TODO(if actually still use impact survey): This case would never execute.
    // All accounts must have an email, so not having an email is never
    // going to return true.
    modalView.value = 'email-verify'
    verificationType.value = VERIFICATION_TYPE.EMAIL_FOR_EMAIL
  } else goToSurveyPage()
}

function goToSurveyPage() {
  AnalyticsService.captureEvent(EVENTS.STUDENT_CLICKED_VIEW_IMPACT_STUDY_SURVEY)
  const surveyId = impactStudyCampaign.value?.surveyId
  if (!surveyId) {
    props.closeModal()
    return
  }

  return $router.push(`/surveys/impact-study/${surveyId}`)
}

async function handleModalViewCount() {
  const campaignId = props.impactStudyCampaignId
  const campaigns = productFlags.value.impactStudyCampaigns
  const campaign = campaigns?.[campaignId]
  if (!campaign) return

  try {
    const updatedCampaign = {
      ...campaign,
      viewCount: campaign.viewCount + 1,
    }
    await NetworkService.upsertImpactStudyCampaign(updatedCampaign)

    const updatedCampaigns = {
      ...campaigns,
      [campaignId]: updatedCampaign,
    }
    productFlagsStore.setImpactStudyCampaigns(updatedCampaigns)
    FeatureFlagService.setPersonPropertiesForFlags({
      [`impactStudySurveyModalViewCount--${campaignId}`]:
        updatedCampaign.viewCount,
    })
    AnalyticsService.captureEvent(
      EVENTS.STUDENT_IMPACT_STUDY_SURVEY_MODAL_SHOWN,
      {
        campaignId,
        viewCount: updatedCampaign.viewCount,
      }
    )
  } catch (err) {
    error.value = (err as Error).message
  }
}

onMounted(async () => {
  try {
    handleModalViewCount()
    modalView.value = 'intro'
  } catch (err) {
    onMountError.value = (err as Error).message
  }
})

watch(modalView, () => {
  goToStep(1)
})
</script>

<template>
  <modal :backText="''">
    <header
      class="cross-icon-container"
      @click="handleClose"
      data-testid="survey-container"
    >
      <cross-icon class="cross-icon" />
    </header>

    <p v-if="onMountError" class="impact-study-error">
      {{ onMountError }}
    </p>

    <section v-if="modalView === 'intro'" class="impact-study-verification">
      <div v-if="currentStep === 1" class="impact-study-verification">
        <section>
          <updog-star-icon class="updog" />
          <h1 class="impact-study-modal__title">
            Take our 5 min survey
            {{ surveyRewardAmount ? ` and earn $${surveyRewardAmount}` : '' }}
          </h1>

          <p class="impact-study-modal__subtitle">
            Help UPchieve learn how we can help students like you improve their
            grades.
            {{
              surveyRewardAmount
                ? ` We'll send you a $${surveyRewardAmount}
            Amazon gift card!`
                : ''
            }}
          </p>
        </section>

        <div v-if="!mobileMode" class="impact-study-modal__separator" />

        <footer>
          <div class="impact-study-buttons">
            <LargeButton
              class="impact-study-buttons--secondary-button"
              @click="handleClose"
            >
              No, thanks
            </LargeButton>
            <LargeButton
              class="impact-study-buttons--secondary-button impact-study-buttons--primary"
              @click="handleViewFromIntroView"
              primary
              :showArrow="false"
            >
              {{ isEmailNeeded ? 'Next' : 'Start survey' }}
            </LargeButton>
          </div>
          <RecaptchaCaption />
        </footer>
      </div>
    </section>

    <section
      v-else-if="modalView === 'email-verify'"
      class="impact-study-verification"
    >
      <div v-if="currentStep === 1" class="impact-study-verification">
        <header>
          <h1 class="impact-study-modal__title">
            Verify your personal email
            {{
              surveyRewardAmount ? ` before earning $${surveyRewardAmount}` : ''
            }}
          </h1>
          <p v-if="surveyRewardAmount" class="impact-study-modal__subtitle">
            We'll send your ${{ surveyRewardAmount }} gift card to your personal
            email
          </p>
        </header>

        <section class="impact-study-modal__section">
          <FormEmail
            v-model="emailToVerify"
            :is-required="true"
            label="Personal email"
          />
          <p v-if="error" class="impact-study-error">
            {{
              error ||
              'We were unable to send a verification code to you. Please try again.'
            }}
          </p>
        </section>

        <div v-if="!mobileMode" class="impact-study-modal__separator" />

        <footer>
          <div class="impact-study-buttons">
            <LargeButton
              class="impact-study-buttons--secondary-button"
              @click="handleClose"
            >
              No, thanks
            </LargeButton>
            <LargeButton
              class="impact-study-buttons--secondary-button impact-study-buttons--primary"
              @click="handleSendCode"
              :disabled="!isValidInput"
              primary
              :showArrow="false"
            >
              Send code
            </LargeButton>
          </div>
          <RecaptchaCaption />
        </footer>
      </div>

      <div v-else-if="currentStep === 2" class="impact-study-verification">
        <VerificationForm
          class="impact-study-modal__section"
          :target="verificationTarget"
          :on-verified="handleVerified"
          @send-failed="handleSendFailed"
        >
          <template #intro>
            <header>
              <h1 class="impact-study-modal__title">
                Enter your verification code
              </h1>
            </header>
          </template>
          <template #secondary-action>
            <LargeButton
              class="impact-study-buttons--secondary-button"
              @click="handleClose"
            >
              No, thanks
            </LargeButton>
          </template>
        </VerificationForm>
      </div>
    </section>
  </modal>
</template>

<style lang="scss" scoped>
.impact-study-modal {
  width: 100%;
  display: flex;
  flex-direction: column;
  text-align: left;

  &__title {
    font-weight: 500;
    @include font-category('display-small');
    margin: 0.5em 0;
    color: $c-soft-black;
  }

  &__subtitle {
    @include font-category('helper-text');
  }

  &__separator {
    border: 1px solid $c-border-grey;
    width: 100%;
    height: 1px;
    margin-top: 1em;
  }
}

.impact-study-buttons {
  width: 100%;
  @include flex-container(row, flex-end, center);
  margin: 1.5em 0;

  button {
    margin-right: 1em;

    &:last-child {
      margin-right: initial;
    }
  }

  &--secondary {
    @include flex-container(row, space-between, center);

    &-button {
      margin: 0 auto;
      width: 100%;
      margin-bottom: 1.3em;

      @include breakpoint-above('small') {
        width: 250px;
        margin-bottom: initial;
      }

      &--primary {
        background-color: $c-information-blue;

        &:hover {
          background: darken($c-information-blue, 5%);
        }
      }

      &--verify {
        margin-left: auto;
      }
    }
  }
}

.impact-study-stepper {
  width: 200px;
  margin: 1em 0 1.5em 0;

  :deep(path) {
    fill: white;
  }
}

.cross-icon-container {
  @include flex-container(row, flex-end);
  cursor: pointer;
  align-self: flex-end;
}

.cross-icon {
  fill: $icon-grey;
  width: 15px;
  height: 15px;
}

.impact-study-question {
  &__title {
    margin-bottom: 5px;
    text-align: left;
    font-weight: 500;
    color: $c-soft-black;
    @include font-category('heading');
  }

  &__responses {
    text-align: left;
    margin-bottom: 1.5em;

    &-images {
      @include flex-container(row, center);
      flex-wrap: wrap;
      margin-top: 2em;
    }
  }

  &__response {
    margin: 0.75em 0;

    &-image {
      flex-basis: 30%;

      @include breakpoint-above('medium') {
        flex-basis: 20%;
      }
    }
  }
}

.impact-study-error {
  color: $c-error-red;
}

.updog {
  height: 100px;
  width: 100px;
}
</style>
