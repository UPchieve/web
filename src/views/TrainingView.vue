<template>
  <div v-if="isVolunteer" class="training-view">
    <div
      class="certificate-container"
      v-if="canDownloadCertificate"
      data-testid="certificate-enabled"
    >
      <div class="certificate-icon-and-text">
        <div class="certificate-icon">
          <certificate-icon />
        </div>
        <div class="certificate-text-container">
          <div class="certificate-header">
            <check />
            <h1 class="certificate-heading">Nationally Certified Tutor</h1>
          </div>
          <div class="certificate-text">
            <p>
              You've completed UPchieve's training and proven you're ready to
              deliver high-quality academic support. Download your certification
              and showcase it on LinkedIn, your resume, or college applications.
            </p>
          </div>
        </div>
      </div>
      <div class="certificate-buttons">
        <button
          type="button"
          @click="downloadCertificate"
          data-testid="download-certificate-button"
        >
          <download-icon />
        </button>
      </div>
    </div>
    <div v-else class="certificate-container-disabled">
      <div class="certificate-icon-and-text">
        <div class="certificate-icon">
          <disabled-certificate-icon />
        </div>
        <div class="certificate-text-container">
          <div class="certificate-header">
            <h1 class="certificate-heading">Nationally Certified Tutor</h1>
          </div>
          <div>
            <p>
              Complete UPchieve's training course, pass a subject quiz, and
              start tutoring to earn your official tutor certification.
            </p>
          </div>
        </div>
      </div>
      <div class="certificate-buttons">
        <ion-popover
          side="top"
          alignment="center"
          :showBackdrop="false"
          trigger="download-icon"
          trigger-action="hover"
        >
          Complete training to download certificate
        </ion-popover>
        <download-icon id="download-icon" class="download-icon-disabled" />
      </div>
    </div>
    <div class="body-container">
      <div class="body-header">Volunteer Training and Certifications</div>
      <p class="instructions">
        On this page you can explore the training and certifications required
        for each school subject that we offer. Start by selecting a subject
        (Math, Science, etc.) and review both the required training and
        certifications. Once you complete the required training and at least one
        certification per subject, then you'll be able to start tutoring for
        that subject.
      </p>
      <loader
        v-if="isLoadingTrainingCourse || isFetchingTraining"
        class="loader--center"
        :height="40"
        :width="40"
      />
      <p v-else-if="fetchingTrainingError || !currentSubject" class="error">
        We had trouble loading the training material. Please try refreshing the
        page.
      </p>
      <template v-else>
        <div class="subject-types">
          <p
            v-for="subjectType in subjectTypes"
            :key="subjectType.key"
            @click="showTopicTraining(subjectType.key)"
            class="subject-types__header-type"
            :class="subjectType.key === currentTopic ? 'is-selected' : null"
          >
            {{ subjectType.displayName }}
          </p>
        </div>

        <accordion-item
          label="Training Courses"
          sublabel="Complete the training in order to begin tutoring students"
          buttonSize="large"
          :alertMessage="requiredTrainingMessage"
          ref="trainingCoursesAccordion"
        >
          <training-drop-down
            v-if="trainingCourseData"
            :headers="['Training', 'Progress', 'Actions']"
            :trainingCourseData="trainingCourseData"
          />
        </accordion-item>

        <accordion-item
          label="Subject Certifications"
          sublabel="Complete at least 1 certification quiz in order to begin tutoring students"
          buttonSize="large"
          data-testid="subject-certifications"
          :isInitiallyOpen="
            initiallyOpenAccordion(currentSubject.certifications)
          "
          ref="subjectCertificationsAccordion"
        >
          <subject-certs-drop-down
            :headers="['Certification', 'Subjects Unlocked', 'Actions']"
            :certData="currentSubject.certifications"
          />
        </accordion-item>

        <accordion-item
          :label="additionalSubjectsAccordionHeader.header"
          :sublabel="additionalSubjectsAccordionHeader.subheader"
          buttonSize="large"
          v-if="currentSubject.additionalSubjects.length > 0"
          :isInitiallyOpen="
            initiallyOpenAccordion(currentSubject.additionalSubjects)
          "
          ref="additionalSubjectsAccordion"
        >
          <additional-subjects-drop-down
            :headers="additionalSubjectsColHeaders"
            :certData="currentSubject.additionalSubjects"
          />
        </accordion-item>

        <accordion-item
          :label="computedSubjectsHeader.header"
          :sublabel="computedSubjectsHeader.subheader"
          buttonSize="large"
          v-if="currentSubject.computedSubjects?.length"
          :isInitiallyOpen="
            initiallyOpenAccordion(currentSubject.computedSubjects)
          "
          id="computed-subjects-accordion"
          data-testid="computed-subjects-accordion"
          ref="computedSubjectsAccordion"
        >
          <additional-subjects-drop-down
            :headers="additionalSubjectsColHeaders"
            :certData="currentSubject.computedSubjects"
            :dropDownType="'computed'"
          />
        </accordion-item>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeMount,
  ref,
  useTemplateRef,
  watch,
} from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useSubjectsStore } from '@/stores/subjects'
import AccordionItem from '@/components/AccordionItem.vue'
import TrainingDropDown from '@/components/TrainingDropDown.vue'
import SubjectCertsDropDown from '@/components/SubjectCertsDropDown.vue'
import AdditionalSubjectsDropDown from '@/components/AdditionalSubjectsDropDown.vue'
import Loader from '@/components/Loader.vue'
import CertificateIcon from '@/assets/certificate_badge_icon.svg'
import DownloadIcon from '@/assets/icons/download_cert_icon.svg'
import Check from '@/assets/check.svg'
import DisabledCertificateIcon from '@/assets/disabled_certificate_icon.svg'
import { IonPopover } from '@ionic/vue'
import NetworkService from '@/services/NetworkService'
import ModalService from '@/services/ModalService'
import { dayjs } from '@/utils/time-utils'
import { isTrainingComplete } from '@/utils/get-training-progress'
import { UpchieveTrainingCourseKeyEnum } from '@/views/TrainingCourseView/types'
import type { UpchieveTrainingCourse } from '@/views/TrainingCourseView/types'
import type {
  TrainingPerTopicPublic,
  TrainingRowPublic,
} from '@/types/training'

type AccordionRef = InstanceType<typeof AccordionItem>

const route = useRoute()
const subjectsStore = useSubjectsStore()
const { getTrainingSubjects } = subjectsStore
const { isFetchingTraining, activeTraining: training } =
  storeToRefs(subjectsStore)
const {
  user,
  isVolunteer,
  hasCompletedVolunteerTraining,
  hasASubjectCertification,
} = storeToRefs(useUserStore())

const certificationsAccordion = useTemplateRef<AccordionRef>(
  'subjectCertificationsAccordion'
)
const additionalAccordion = useTemplateRef<AccordionRef>(
  'additionalSubjectsAccordion'
)
const computedAccordion = useTemplateRef<AccordionRef>(
  'computedSubjectsAccordion'
)

const currentTopic = ref('')
const trainingCourseData = ref<UpchieveTrainingCourse | null>(null)
const fetchingTrainingError = ref(false)
const isLoadingTrainingCourse = ref(true)
const firstSessionDate = ref<string | null>(null)

function topicTraining(key: string): TrainingPerTopicPublic | undefined {
  const topic = training.value[key]
  return topic && !Array.isArray(topic) ? topic : undefined
}

const openToSubject = computed(() => route.query.openTo)
const currentSubject = computed(() => topicTraining(currentTopic.value))

const requiredTrainingMessage = computed(() =>
  !hasCompletedVolunteerTraining.value ? '1 course required' : ''
)
const additionalSubjectsColHeaders = [
  'Subject',
  'Alternative Certifications',
  '',
]
const additionalSubjectsAccordionHeader = {
  header: 'Additional Subjects',
  subheader: `We're always improving our training, here's a list of older certifications that will unlock subjects. We'd still recommend getting your new certifications as our training has improved!`,
}
const computedSubjectsHeader = computed(() =>
  currentTopic.value === 'math'
    ? {
        header: 'Integrated Math',
        subheader: 'Click here to learn more about Integrated Math',
      }
    : {
        header: 'Computed Subjects',
        subheader:
          'These are subjects that require multiple certifications to be completed',
      }
)
const subjectTypes = computed(() => {
  const types = training.value.subjectTypes
  if (!Array.isArray(types)) return []
  return types.filter(
    (subjectType) =>
      (topicTraining(subjectType.key)?.certifications.length ?? 0) > 0
  )
})
const canDownloadCertificate = computed(
  () =>
    hasCompletedVolunteerTraining.value &&
    hasASubjectCertification.value &&
    !!firstSessionDate.value
)
const effectiveDate = computed(() =>
  firstSessionDate.value
    ? dayjs(firstSessionDate.value).format('MM/DD/YYYY')
    : ''
)
const volunteerFullName = computed(
  () => `${user.value.firstName} ${user.value.lastName}`
)

function currentSectionRef() {
  const subject = currentSubject.value
  if (!openToSubject.value || !subject) return undefined
  const hasCert = (rows?: TrainingRowPublic[]) =>
    !!rows?.some((cert) => cert.key === openToSubject.value)
  if (hasCert(subject.certifications)) return certificationsAccordion.value
  if (hasCert(subject.additionalSubjects)) return additionalAccordion.value
  if (hasCert(subject.computedSubjects)) return computedAccordion.value
  return undefined
}

async function getTrainingCourseData() {
  const trainingCourseResponse = await NetworkService.getTrainingCourse(
    UpchieveTrainingCourseKeyEnum.CURRENT
  )
  trainingCourseData.value = {
    ...trainingCourseResponse.data.course,
    isComplete: isTrainingComplete(),
  }
}

function initiallyOpenAccordion(certifications: TrainingRowPublic[]) {
  // `?openTo=` (empty) opens every accordion: AccordionItem casts '' to true
  if (openToSubject.value === '') return true
  return (
    !!openToSubject.value &&
    certifications.some((cert) => cert.key === openToSubject.value)
  )
}

function showTopicTraining(topic: string) {
  currentTopic.value = topic
}

function setInitialTopic() {
  currentTopic.value = subjectTypes.value[0].key
}

async function getFirstSessionDate() {
  try {
    const {
      data: { firstSessionDate: date },
    } = await NetworkService.getVolunteerFirstSessionDate()
    firstSessionDate.value = date ?? null
  } catch {
    firstSessionDate.value = null
  }
}

function downloadCertificate() {
  const canvas = document.createElement('canvas')
  canvas.width = 2892
  canvas.height = 1623
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const certificateImg = new Image()
  certificateImg.src = '/blank_tutor_certificate.png'

  certificateImg.onload = () => {
    ctx.drawImage(certificateImg, 0, 0, canvas.width, canvas.height)

    ctx.font = "80px 'Brush Script MT', cursive"
    ctx.fillStyle = '#000'
    ctx.textAlign = 'center'
    ctx.fillText(volunteerFullName.value, canvas.width / 2, 850)

    ctx.font = "40px 'Times New Roman', serif"
    ctx.fillText(effectiveDate.value, canvas.width / 2 - 840, 1275)

    const link = document.createElement('a')
    link.href = canvas.toDataURL('image/png')
    link.download = 'UPchieveTutorCertificate.png'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  certificateImg.onerror = () => {
    void ModalService.showAlert(
      'Error',
      'Could not load certificate background image. Please try again later.'
    )
  }
}

onBeforeMount(async () => {
  if (Object.entries(training.value).length === 0) await getTrainingSubjects()
  else setInitialTopic()
})

onBeforeMount(async () => {
  try {
    isLoadingTrainingCourse.value = true
    await getTrainingCourseData()
  } catch {
    fetchingTrainingError.value = true
  } finally {
    isLoadingTrainingCourse.value = false
  }
  await getFirstSessionDate()
})

watch(
  () => training.value.subjectTypes,
  (newValue, oldValue) => {
    const nowLoaded = newValue && !oldValue
    if (nowLoaded) setInitialTopic()
  },
  { deep: true }
)

watch(currentSubject, (newValue, oldValue) => {
  // Scroll the dropdown named by the `openTo` query parameter into view once the subject loads
  if (!oldValue && newValue && openToSubject.value) {
    void nextTick(() => {
      currentSectionRef()?.$el.scrollIntoView({
        behavior: 'smooth',
        block: 'end',
      })
    })
  }
})
</script>

<style lang="scss" scoped>
.certificate-container {
  @include flex-container(row, space-between, center);
  max-width: 1200px;
  width: 100%;
  border-radius: 7px;
  padding: 20px;
  background: #f2fbf9;
  margin-bottom: 20px;
  gap: 16px;
}

.certificate-container-disabled {
  @include flex-container(row, space-between, center);
  max-width: 1200px;
  width: 100%;
  border-radius: 7px;
  padding: 20px;
  background: #f1f3f6;
  margin-bottom: 20px;
  gap: 16px;
  border: 2px solid #d8dee5;
}

.certificate-icon-and-text {
  @include flex-container(row, center, center);
  gap: 16px;
}

.certificate-header {
  @include flex-container(row, left, center);
  gap: 8px;
}

.certificate-heading {
  font-size: 26px;
}

.certificate-text {
  margin-left: 36px;
}

.body-container {
  max-width: 1200px;
  width: 100%;
  border-radius: 8px;
  background: #fff;
  padding: 40px 15px 80px;

  @include breakpoint-above('large') {
    padding: 40px 40px 80px;
  }

  .body-header {
    @include font-category('display-small');
    text-align: left;
    margin: 0 0 20px 0;
  }
}

.training-view {
  padding: 10px;

  @include breakpoint-above('large') {
    padding: 40px;
  }
}

a {
  color: inherit;
  text-decoration: none;
  cursor: pointer;
}

.instructions {
  text-align: left;
  font-size: 16px;
  color: $c-secondary-grey;
}

.subject-types {
  @include flex-container(row, space-around, center);
  margin-top: 2em;
  text-align: center;

  &__header-type {
    flex-basis: 100%;
    padding-bottom: 0.8em;
    font-size: 16px;
    border-bottom: 4px solid transparent;

    &:hover {
      cursor: pointer;
    }
  }
}

.is-selected {
  border-bottom: 4px solid $c-success-green;
}

.loader--center {
  margin-top: 2em;
  text-align: center;
}

.error {
  color: $c-error-red;
}

ion-popover::part(content) {
  background-color: #323338;
  color: #fff;
  font-size: 14px;
  padding: 8px;
}
</style>
