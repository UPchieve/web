<script lang="ts" setup>
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { computed, ref } from 'vue'
import { useStore } from 'vuex'
import {
  EVENTS,
  SHARED_ONLINE_STATUS_DESCRIPTION,
  type ShareInfoFieldKey,
} from '@/consts'
import UserService from '@/services/UserService'
import BackGroundInfoField from '@/components/BackgroundInfoField.vue'
import ShareInfoFieldsForm from '@/components/ShareInfoFieldsForm.vue'
import PencilIcon from '@/assets/pencil.svg'
import { VolunteerOccupations } from '@/services/VolunteerService'
import AnalyticsService from '@/services/AnalyticsService'
import {
  isProfileInfoField,
  toPublicProfileInfoShared,
  volunteerDataFromUser,
} from '@/utils/build-share-info-message'
import TutorInfoCard from '@/components/TutorInfoCard.vue'
import VolunteerShareInfoModal from '@/components/VolunteerShareInfoModal.vue'

const emit = defineEmits<{
  (e: 'error', err: any): void
  (e: 'success'): void
}>()

const store = useStore()
const user = computed(() => store.state.user.user)

const occupations = ref<string[]>([...(user.value.occupation ?? [])])
const isEditing = ref(false)
const showInputErrors = ref(false)
const college = ref(user.value.college ?? '')
const company = ref(user.value.company ?? '')
const gradeLevel = ref(user.value.gradeLevel ?? '')
const highSchoolId = ref(user.value.schoolId ?? '')
const highSchoolName = ref(user.value.schoolName ?? '')
const cannotFindHighSchool = ref(false)
const city = ref(user.value.city ?? '')
const state = ref(user.value.state ?? '')
const country = ref(user.value.country ?? '')
const publicProfileKeys = computed<ShareInfoFieldKey[]>(
  () => user.value.publicProfileKeys ?? []
)
// null means the coach hasn't saved a choice yet (dismissing the dashboard
// modal doesn't count), so they get a second prompt here
const hasChosenSharing = computed(() => user.value.publicProfileKeys != null)
const sharesProfileInfo = computed(() =>
  publicProfileKeys.value.some(isProfileInfoField)
)
const sharesOnlineStatus = computed(() =>
  publicProfileKeys.value.includes('onlineStatus')
)
const showShareInfoModal = ref(false)

if (occupations.value.length === 0) {
  AnalyticsService.captureEvent(EVENTS.COACH_HAS_NO_OCCUPATION)
} else {
  AnalyticsService.captureEvent(EVENTS.COACH_HAS_OCCUPATION)
}

const isInHighSchool = computed(() =>
  occupations.value.includes(VolunteerOccupations.HIGH_SCHOOL_STUDENT)
)

if (isInHighSchool.value) {
  if (highSchoolId.value) {
    AnalyticsService.captureEvent(EVENTS.COACH_HAS_SCHOOL)
  } else {
    AnalyticsService.captureEvent(EVENTS.COACH_HAS_NO_SCHOOL)
  }
}

const isCollegeEducated = computed(
  () =>
    occupations.value.includes(VolunteerOccupations.UNDERGRAD_STUDENT) ||
    occupations.value.includes(VolunteerOccupations.GRAD_STUDENT)
)
const isWorking = computed(
  () =>
    occupations.value.includes(VolunteerOccupations.WORKING_FULL_TIME) ||
    occupations.value.includes(VolunteerOccupations.WORKING_PART_TIME)
)

const editButtonLabel = computed(() => (isEditing.value ? 'Save' : 'Edit'))
const hasOccupationInfo = computed(() => occupations.value.length > 0)

const isInUnitedStates = computed(
  () => country.value === 'United States of America'
)
const isUsHighSchooler = computed(
  () => isInHighSchool.value && isInUnitedStates.value
)

const hasExistingStudentSchool = computed(
  () => store.getters['user/hasExistingStudentSchool']
)
const shouldShowSchoolField = computed(
  () => isUsHighSchooler.value && !hasExistingStudentSchool.value
)

const isShowInfoOptInEnabled = computed(
  () => useFeatureFlagsStore().isShowInfoOptInEnabled
)
const shareInfoVolunteerData = computed(() => volunteerDataFromUser(user.value))
const sharedInfoPreview = computed(() =>
  toPublicProfileInfoShared(
    shareInfoVolunteerData.value,
    publicProfileKeys.value
  )
)
const shareInfoFormRef = ref<InstanceType<typeof ShareInfoFieldsForm>>()

async function onEditButtonClick() {
  if (!isEditing.value) {
    AnalyticsService.captureEvent(EVENTS.COACH_CLICKED_EDIT_BACKGROUND_INFO)
    isEditing.value = true
    return
  }

  if (
    !country.value ||
    !city.value ||
    (isInUnitedStates.value && !state.value) ||
    occupations.value.length === 0 ||
    (shouldShowSchoolField.value &&
      !highSchoolId.value &&
      !cannotFindHighSchool.value)
  ) {
    showInputErrors.value = true
    return
  }

  const previousOccupations = occupations.value
  const previousCollege = college.value
  const previousCompany = company.value
  const previousGradeLevel = gradeLevel.value
  const previousHighSchoolId = highSchoolId.value
  const previousHighSchoolName = highSchoolName.value
  const previousCannotFindHighSchool = cannotFindHighSchool.value
  const previousCity = city.value
  const previousCountry = country.value
  const previousState = state.value

  const clearsSchool =
    !hasExistingStudentSchool.value && !isUsHighSchooler.value
  // the student role owns this school, so it stays out of the payload
  const schoolUpdate = hasExistingStudentSchool.value
    ? {}
    : { schoolId: clearsSchool ? null : highSchoolId.value }

  try {
    await UserService.setProfile(
      {
        occupation: occupations.value,
        college: college.value,
        company: company.value,
        ...(gradeLevel.value ? { gradeLevel: gradeLevel.value } : {}),
        ...schoolUpdate,
        state: state.value,
        country: country.value,
        city: city.value,
      },
      store
    )
    if (clearsSchool) {
      highSchoolId.value = ''
      highSchoolName.value = ''
    }

    // Only save sharing when the coach changed it, so an undecided coach who
    // edits their city isn't recorded as having chosen
    if (shareInfoFormRef.value?.hasChanges) {
      await shareInfoFormRef.value.save()
    }

    AnalyticsService.captureEvent(EVENTS.COACH_SAVED_BACKGROUND_INFO)
    showInputErrors.value = false
    isEditing.value = false
    emit('success')
  } catch (err) {
    occupations.value = previousOccupations
    college.value = previousCollege
    company.value = previousCompany
    gradeLevel.value = previousGradeLevel
    highSchoolId.value = previousHighSchoolId
    highSchoolName.value = previousHighSchoolName
    cannotFindHighSchool.value = previousCannotFindHighSchool
    city.value = previousCity
    state.value = previousState
    country.value = previousCountry
    AnalyticsService.captureEvent(EVENTS.COACH_ERRORED_ON_SAVE_BACKGROUND_INFO)
    emit('error', err)
  }
}
</script>

<template>
  <div class="edit-occupation">
    <div class="occupation-heading">
      <div class="prompt">Your Background Information</div>
      <button
        type="button"
        class="field-button"
        data-testid="edit-background-info-btn"
        @click="onEditButtonClick"
      >
        <PencilIcon class="edit-occupation-icon" />
        {{ editButtonLabel }}
      </button>
    </div>
    <div class="description">
      Keep your location, occupation, education, and workplace information
      current.
    </div>

    <div v-show="!isEditing" class="answer occupation-answer">
      <template v-if="hasOccupationInfo">
        <div v-if="country">Country: {{ country }}</div>
        <div v-if="state && isInUnitedStates">State: {{ state }}</div>
        <div v-if="city && country">City: {{ city }}</div>
        <div v-if="college && isCollegeEducated">
          College/university: {{ college }}
        </div>
        <ul>
          <li v-for="occupation in occupations" :key="occupation">
            {{ occupation }}
          </li>
        </ul>
        <div v-if="company && isWorking">Company: {{ company }}</div>
        <div v-if="highSchoolName && isUsHighSchooler">
          School: {{ highSchoolName }}
        </div>
        <div v-if="gradeLevel && isInHighSchool">
          Grade level: {{ gradeLevel }}
        </div>
      </template>
      <template v-else>No background information provided</template>
    </div>

    <div
      v-if="isShowInfoOptInEnabled"
      v-show="!isEditing"
      class="share-info-preview-section"
    >
      <div class="prompt">Information shared with students</div>
      <TutorInfoCard
        v-if="sharesProfileInfo"
        :info="sharedInfoPreview"
        viewer-role="volunteer"
        class="tutor-info-card"
      />
      <div
        v-else-if="hasChosenSharing && !sharesOnlineStatus"
        class="description"
      >
        Nothing will be shared with your students.
      </div>
      <div
        v-else-if="!hasChosenSharing"
        class="share-info-prompt"
        data-testid="share-info-prompt"
      >
        <div class="share-info-prompt-header">
          New: help students get to know you
        </div>
        <div class="description">
          Choose what students see about you during sessions.
        </div>
        <button
          type="button"
          class="uc-form-button share-info-prompt-button"
          data-testid="share-info-prompt-button"
          @click="showShareInfoModal = true"
        >
          Choose what to share
        </button>
      </div>
      <div
        v-if="sharesOnlineStatus"
        class="description"
        data-testid="shared-online-status"
      >
        {{ SHARED_ONLINE_STATUS_DESCRIPTION }}
      </div>
      <VolunteerShareInfoModal
        v-if="showShareInfoModal"
        :info="shareInfoVolunteerData"
        from-profile
        :closeModal="() => (showShareInfoModal = false)"
      />
    </div>

    <BackGroundInfoField
      v-show="isEditing"
      v-model="occupations"
      v-model:college="college"
      v-model:company="company"
      v-model:grade-level="gradeLevel"
      v-model:high-school-id="highSchoolId"
      v-model:high-school-name="highSchoolName"
      v-model:cannot-find-high-school="cannotFindHighSchool"
      v-model:country="country"
      v-model:city="city"
      v-model:state="state"
      :show-input-errors="showInputErrors"
    />
    <div
      v-if="isShowInfoOptInEnabled"
      v-show="isEditing"
      class="share-info-section"
    >
      <div class="prompt">Share With Your Students</div>
      <div class="description">
        Choose which information, if any, your students see about you during
        sessions. This is separate from the background information above.
        Changes save with the button above.
      </div>
      <ShareInfoFieldsForm
        ref="shareInfoFormRef"
        :showButtons="false"
        :info="shareInfoVolunteerData"
        stacked-layout
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
ul {
  list-style-type: none;
  padding: 0;
  margin: 0;
}

.prompt {
  @include font-category('subheading');
}
.occupation-heading {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
}

.answer {
  font-weight: 600;
}

.occupation-answer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: baseline;
}

.occupation-answer ul {
  margin-left: 20px;
}

.description {
  margin: 8px 0px;
  @include font-category('helper-text');
}

.share-info-section {
  margin-top: 24px;
  padding-top: 24px;
  border-top: 1px solid $c-border-grey;
}

.share-info-preview-section {
  margin-top: 16px;
}

.share-info-prompt {
  margin-top: 8px;
  padding: 16px;
  border-radius: 8px;
  border: 1px solid $c-success-green;
  background-color: rgba($c-success-green, 0.08);

  .description {
    margin: 4px 0 12px;
  }
}

.share-info-prompt-header {
  color: $c-hover-green;
  font-weight: 600;
  font-size: 14px;
}

.share-info-prompt-button {
  margin: 0;
}

.field-button {
  color: $c-soft-black;
  border-radius: 0px;
  border: none;
  background-color: transparent;
  display: flex;
  flex-direction: row;
  align-items: baseline;
  gap: 4px;

  &:hover {
    background-color: transparent;
    color: $c-soft-black;
  }
}

.edit-occupation-icon {
  height: 14px;
  width: 14px;
}

.tutor-info-card {
  margin-top: 16px;
}
</style>
