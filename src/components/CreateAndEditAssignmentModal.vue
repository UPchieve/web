<template>
  <modal class="create-assignment-wrapper">
    <loader v-if="isSubmitting" overlay />
    <div class="modal-container">
      <h1>{{ headingText }} Tutoring Assignment</h1>
      <FormInput
        label="Title"
        v-model="assignmentName"
        placeholder="Untitled Assignment"
        class="untitled"
      />
      <div class="assignment-details">
        <div class="assignment-details-row">
          <FormDateInput
            label="Start Date"
            name="start-date"
            class="date-input assignment-name"
            v-model="startDate"
            :placeholder="startDate"
            :minDate="new Date()"
          />
          <FormDateInput
            label="Due Date"
            name="due-date"
            class="date-input assignment-name"
            v-model="dueDate"
            :placeholder="dueDate"
            :minDate="new Date(minDueDate)"
          />
        </div>
        <div class="assignment-details-row">
          <FormSelect
            label="Assign to class(es)"
            name="classes"
            class="assignment-name"
            :options="classes"
            optionTextField="name"
            v-model="selectedClasses"
            :multiple="true"
            :disabled="disableClassSelection"
          />
          <FormSelect
            label="Selected student(s)"
            name="students"
            class="assignment-name"
            :options="classStudents"
            optionTextField="firstName"
            :multiple="true"
            v-model="selectedStudents"
            :disabled="showStudentsInClassDisabled"
          />
        </div>
        <div class="assignment-details-row">
          <FormSelect
            label="Subject"
            name="session-to-complete"
            class="session-dropdown"
            :options="allSubjects"
            :multiple="false"
            optionTextField="displayName"
            groupField="topicName"
            group="subjects"
            v-model="selectedSessionToComplete"
          />
          <FormInput
            label="Number of sessions to complete"
            v-model="numSessions"
            type="number"
            placeholder="1"
            class="assignment-name"
            :minValue="1"
          />
          <FormInput
            label="Minimum time per session"
            v-model="numMinutes"
            type="number"
            placeholder="10"
            class="assignment-name"
            :minValue="1"
          />
        </div>
        <div class="uc-form-element">
          <div class="upload-files">
            <label for="upload-pdf">Upload Assignment Documents</label>
            <div class="file-dialog">
              <div
                title="Upload photo"
                tabindex="0"
                @click="openFileDialog"
                @keydown.enter="openFileDialog"
              >
                <FileDialog
                  ref="fileDialog"
                  class="upload-photo"
                  accept="image/*, application/pdf"
                  @file-selected="uploadDocument"
                  @file-too-large="handleFileTooLarge"
                  :multiple="true"
                  :maxFileSizeBytes="MAX_UPLOAD_SIZE_BYTES"
                />

                <div class="upload-button">
                  <span class="upload-text">Click to upload</span
                  ><PhotoUploadIcon class="toolbar-icon--photo" />
                </div>
              </div>
              <div class="uploaded-files" v-if="files.length > 0">
                <div
                  v-for="(file, index) in files"
                  :key="index"
                  class="file-item"
                >
                  <span class="file-name">{{ file.name }}</span>
                  <button
                    type="button"
                    class="delete-file"
                    @click="deleteFile(index)"
                    title="Remove file"
                  >
                    x
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div class="uc-form-element w-full">
            <div class="uc-row justify-between">
              <label for="description-input">Instructions</label>
            </div>
            <textarea
              type="text"
              id="description"
              autocomplete="off"
              class="description-input"
              name="description"
              v-model="description"
            ></textarea>
          </div>
        </div>
      </div>
      <div class="right-btns">
        <button
          type="button"
          class="uc-form-button cancel-button"
          @click="close()"
        >
          Cancel
        </button>
        <button
          type="button"
          class="uc-form-button save-button"
          data-testid="create-assignment-btn"
          :disabled="!isFormValid"
          @click="createAssignment()"
        >
          {{ isEdit ? 'Save for this class' : 'Assign' }}
        </button>
      </div>
    </div>
  </modal>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { storeToRefs } from 'pinia'
import { useSubjectsStore } from '@/stores/subjects'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useAppModalStore } from '@/stores/app/modal'
import { dayjs } from '@/utils/time-utils'
import FormInput from '@/components/FormInput.vue'
import FormDateInput from './FormInputs/FormDateInput.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import Loader from '@/components/Loader.vue'
import Modal from '@/components/Modal.vue'
import FileDialog from '@/components/FileDialog.vue'
import PhotoUploadIcon from '@/assets/whiteboard_icons/photo-upload.svg'
import ModalService from '@/services/ModalService'
import { BYTES_PER_MEGABYTE, formatBytes } from '@/utils/bytes'
import { processImage, isAllowedImageMime } from '@/utils/image-pipeline'
import { plural } from '@/utils/plural'
import type { TeacherAssignmentPublic } from '@/types/assignments'
import type {
  StudentUserProfilePublic,
  TeacherClassPublic,
} from '@/types/teachers'
import type { SubjectWithTopicPublic, TopicPublic } from '@/types/subjects'

type ActiveSubject = Pick<
  SubjectWithTopicPublic,
  'id' | 'name' | 'displayName' | 'topicId' | 'topicName'
>

type ActiveTopic = {
  topicId: number
  topicName: string
  subjects: ActiveSubject[]
}

type AssignmentData = {
  id?: string
  description: string | null
  title: string
  numberOfSessions: number | string
  minDurationInMinutes: number | string
  dueDate: Date
  startDate: Date
  isRequired: boolean
  subjectId?: number
  classId: string
}

type AssignmentSubmission = {
  assignmentData: AssignmentData
  selectedClasses: TeacherClassPublic[]
  studentsToAdd: string[]
  files: File[]
}

type CreateAssignmentSubmission = AssignmentSubmission & {
  currentClass: TeacherClassPublic
}

type EditAssignmentSubmission = AssignmentSubmission & {
  studentsToRemove: string[]
  selectedStudentIds: string[]
}

type EditableAssignment = TeacherAssignmentPublic & { studentIds: string[] }

type CreateAndEditAssignmentModalData = {
  classes: TeacherClassPublic[]
  currentClass: TeacherClassPublic
  classStudents?: StudentUserProfilePublic[]
  topics: Pick<TopicPublic, 'id' | 'name' | 'displayName'>[]
} & (
  | {
      assignment?: undefined
      onAssignmentCreated: (
        submission: CreateAssignmentSubmission
      ) => Promise<{ savedAssignment?: { id: string } } | undefined>
    }
  | {
      assignment: EditableAssignment
      onAssignmentEdited: (
        submission: EditAssignmentSubmission
      ) => Promise<unknown>
    }
)

const props = defineProps<{
  modalData: CreateAndEditAssignmentModalData
}>()

const MAX_UPLOAD_SIZE_BYTES = BYTES_PER_MEGABYTE * 5

const { subjectRequestRollout } = storeToRefs(useFeatureFlagsStore())
const { subjects } = storeToRefs(useSubjectsStore())
const { hide: hideAppModal } = useAppModalStore()

const fileDialog = useTemplateRef<InstanceType<typeof FileDialog>>('fileDialog')

function getActiveSubjects(): ActiveTopic[] {
  const currentTopicId = props.modalData.currentClass.topicId

  const filteredSubjects = Object.values(subjects.value)
    .filter(
      (subject) =>
        subject.active || subjectRequestRollout.value.includes(subject.name)
    )
    .map(
      (subject): ActiveSubject => ({
        id: subject.id,
        name: subject.name,
        displayName: subject.displayName,
        topicId: subject.topicId,
        topicName: subject.topicName,
      })
    )

  const topicsAndSubjects: Record<string, ActiveTopic> = {}
  props.modalData.topics.forEach((topic) => {
    topicsAndSubjects[topic.name] = {
      topicId: topic.id,
      topicName: topic.displayName,
      subjects: filteredSubjects.filter(
        (subj) => subj.topicName === topic.name
      ),
    }
  })

  return Object.values(topicsAndSubjects).sort((a, b) =>
    a.topicId === currentTopicId ? -1 : b.topicId === currentTopicId ? 1 : 0
  )
}

const assignmentName = ref('')
const startDate = ref(dayjs().format('YYYY-MM-DD'))
const dueDate = ref(dayjs().add(7, 'days').endOf('day').format('YYYY-MM-DD'))
const selectedClasses = ref<TeacherClassPublic[]>([])
const allSubjects = ref<ActiveTopic[]>(getActiveSubjects())
const selectedSessionToComplete = ref<Partial<ActiveSubject>>({})
const numSessions = ref<number | string>(1)
const numMinutes = ref<number | string>(10)
const description = ref<string | null>(null)
const selectedStudents = ref<StudentUserProfilePublic[]>([])
const headingText = ref('Create a')
const isEdit = ref(false)
const assignmentId = ref('')
const files = ref<File[]>([])
const isSubmitting = ref(false)

const { assignment } = props.modalData
if (assignment) {
  isEdit.value = true
  headingText.value = 'Edit'

  assignmentId.value = assignment.id
  assignmentName.value = assignment.title ?? ''
  startDate.value = dayjs(assignment.startDate).format('YYYY-MM-DD')
  dueDate.value = dayjs(assignment.dueDate).format('YYYY-MM-DD')
  numSessions.value = assignment.numberOfSessions ?? ''
  numMinutes.value = assignment.minDurationInMinutes ?? ''
  description.value = assignment.description || ''

  const assignmentSubject = Object.values(subjects.value).find(
    (subject) => subject.id === assignment.subjectId
  )

  if (assignmentSubject) {
    const filteredSubjects =
      allSubjects.value.find(
        (subj) => subj.topicId === assignmentSubject.topicId
      )?.subjects || []

    selectedSessionToComplete.value = filteredSubjects.filter(
      (subj) => subj.id === assignment.subjectId
    )[0]
  }
}

const classes = props.modalData.classes
selectedClasses.value = classes.filter(
  (c) => c.id === props.modalData.currentClass.id
)
const classStudents = props.modalData.classStudents ?? []
selectedStudents.value = assignment
  ? classStudents.filter((student) =>
      assignment.studentIds.includes(student.id)
    )
  : classStudents

const isFormValid = computed(
  () =>
    assignmentName.value &&
    startDate.value &&
    dueDate.value &&
    selectedClasses.value.length >= 1 &&
    Object.keys(selectedSessionToComplete.value).length &&
    numSessions.value &&
    numMinutes.value
)

const disableClassSelection = computed(
  () => isEdit.value || !!assignmentId.value
)

const showStudentsInClassDisabled = computed(
  () => selectedClasses.value.length !== 1
)

const minDueDate = computed(() =>
  dayjs(startDate.value).add(1, 'day').endOf('day').toDate()
)

function close() {
  hideAppModal()
}

function openFileDialog(event: Event) {
  fileDialog.value?.openFileDialog(event)
}

async function uploadDocument(eventData: { files: File[] }) {
  for (let file of eventData.files) {
    if (isAllowedImageMime(file.type)) {
      const processed = await processImage(file)
      if (processed) file = processed
    }
    files.value.push(file)
  }
}

function deleteFile(index: number) {
  files.value.splice(index, 1)
}

function handleFileTooLarge(oversizedFiles: File[]) {
  const fileNames = oversizedFiles.map((file) => file.name).join(', ')
  const maxLabel = formatBytes(MAX_UPLOAD_SIZE_BYTES)
  void ModalService.showAlert(
    'File Too Large',
    `${fileNames} ${plural(oversizedFiles.length, 'is', 'are')} too large! Max size allowed is ${maxLabel}. Please try again.`
  )
}

async function createAssignment() {
  try {
    isSubmitting.value = true
    const { modalData } = props
    const assignmentData: AssignmentData = {
      description: description.value,
      title: assignmentName.value,
      numberOfSessions: numSessions.value,
      minDurationInMinutes: numMinutes.value,
      dueDate: dayjs(dueDate.value).endOf('day').toDate(),
      startDate: dayjs(startDate.value).startOf('day').toDate(),
      isRequired: false,
      subjectId: selectedSessionToComplete.value.id,
      classId: modalData.currentClass.id,
    }
    if (assignmentId.value) {
      assignmentData.id = assignmentId.value
    }
    if (modalData.assignment) {
      const currentStudentsAssigned = modalData.assignment.studentIds
      const selectedStudentIds = selectedStudents.value.map(
        (student) => student.id
      )

      const studentsToRemove = currentStudentsAssigned.filter(
        (id) => !selectedStudentIds.includes(id)
      )
      const studentsToAdd = selectedStudentIds.filter(
        (id) => !currentStudentsAssigned.includes(id)
      )

      await modalData.onAssignmentEdited({
        assignmentData,
        selectedClasses: selectedClasses.value,
        studentsToAdd,
        studentsToRemove,
        selectedStudentIds,
        files: files.value,
      })
    } else {
      const result = await modalData.onAssignmentCreated({
        assignmentData,
        selectedClasses: selectedClasses.value,
        studentsToAdd: selectedStudents.value.map((s) => s.id),
        files: files.value,
        currentClass: modalData.currentClass,
      })

      if (result?.savedAssignment) {
        assignmentId.value = result.savedAssignment.id
      }
    }
  } finally {
    isSubmitting.value = false
  }
}
</script>

<style lang="scss">
.create-assignment-wrapper .upc-modal-form {
  @include breakpoint-above('medium') {
    max-width: 1000px !important;
  }
}
</style>

<style lang="scss" scoped>
.modal-container h1 {
  text-align: left;
  font-size: 20px;
  color: $c-secondary-grey;
}

.assignment-details-row {
  @include flex-container(row, space-between);
  justify-content: left;
  gap: 12px;
  overflow: visible;
}

.assignment-details-col {
  @include flex-container(column, left);
}

.untitled {
  max-width: 67%;
  margin: 4px;
}

.assignment-name,
.session-dropdown {
  max-width: 33%;
  margin: 4px;
}

/* TODO: create custom textarea input*/
.description-input {
  @include flex-container(column);
  border: 1px solid $c-border-grey;
  border-radius: 4px;
  box-shadow: none;
  box-sizing: border-box;
  height: 100px;
  padding: 11px 13px;
  width: 100%;
  &:focus {
    outline: 1px solid $c-information-blue;
  }

  &-invalid {
    outline: 1px solid $c-error-red;
  }
  margin: 4px;
}

.right-btns {
  @include flex-container(row, right, flex-end);
  margin-top: 12px;
  gap: 15px;
}

.right-btns button {
  min-width: 200px;
  padding: 20px;
}

.cancel-button {
  border: 1px solid #000000;
  background-color: white;
  color: #000;
}

.uc-form-button,
.save-button {
  width: auto;
}

.upload-files {
  @include flex-container(column, center, flex-start);
  width: 100%;

  .file-dialog {
    @include flex-container(row, flex-start, center);
    width: 100%;
    margin: 8px;

    &:hover {
      cursor: pointer;
    }

    .upload-button {
      @include flex-container(row, center, flex-end);
      gap: 6px;
      margin-left: 6px;

      .upload-text {
        font-size: 12px;
        white-space: nowrap;
      }
    }
  }

  .uploaded-files {
    width: 100%;
    margin-left: 1rem;

    .file-item {
      @include flex-container(row, flex-start, center);
      font-size: 12px;
      width: 100%;

      .file-name {
        margin-right: 1rem;
        word-break: break-all;
      }

      .delete-file {
        background: none;
      }
    }
  }
}

.uc-form-element {
  width: 100%;

  .uc-row {
    justify-content: space-between;
  }

  .description-input {
    width: 100%;
  }
}
</style>
