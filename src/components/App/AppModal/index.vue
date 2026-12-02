<template>
  <!-- To simplify, we could just bring the ModalTemplate into this component. -->
  <!-- A hide() then show() in one tick keeps AppModal mounted; the key remounts
       ModalTemplate so it captures the new opener. -->
  <modal-template
    :key="showCount"
    v-on:cancel="onCancel"
    v-on:accept="onAccept"
    :back-text="modalData.backText"
    :accept-text="modalData.acceptText"
    :accept-button-variant="modalData.acceptButtonVariant"
    :alert-modal="modalData.alertModal"
    :enable-accept="enableAccept"
    :important="modalData.important"
    :showTemplateButtons="modalData.showTemplateButtons"
    :showSeparator="modalData.showSeparator"
    :show-accept="modalData.showAccept"
    :modalComponentName="modalComponentName"
  >
    <component
      v-if="modalComponent"
      v-bind:is="modalComponent"
      v-on:enable-accept="onEnableAccept"
      :modal-data="modalData"
      v-bind="modalComponentProps"
      ref="AppModalChild"
    />
  </modal-template>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { storeToRefs } from 'pinia'
import { useAppModalStore } from '@/stores/app/modal'
import ModalTemplate from './ModalTemplate.vue'
import RejoinSessionModal from './RejoinSessionModal.vue'
import ConfirmModal from './ConfirmModal.vue'
import SubjectSelectionModal from '@/views/DashboardView/StudentDashboard/SubjectSelection/SubjectSelectionModal.vue'
import ReferralModal from '@/views/DashboardView/ReferralModal.vue'
import VolunteerOnboardingModal from '@/views/DashboardView/VolunteerDashboard/VolunteerOnboardingModal.vue'
import ReportSessionModal from '@/views/SessionView/ReportSessionModal.vue'
import CreateTeacherClassModal from '@/components/CreateTeacherClassModal.vue'
import TeacherClassCodeModal from '@/components/TeacherClassCodeModal.vue'
import CreateAndEditAssignmentModal from '@/components/CreateAndEditAssignmentModal.vue'
import StudentCompletionModal from '@/components/StudentCompletionModal.vue'
import EditTeacherClassModal from '@/components/EditTeacherClassModal.vue'
import RemoveAssignmentConfirmationModal from '@/components/RemoveAssignmentConfirmationModal.vue'
import BecomeAVolunteerModal from '@/views/BecomeAVolunteerModal.vue'
import VerificationAppModal from './VerificationAppModal.vue'
import DeleteAccountConfirmationModal from '@/components/DeleteAccountConfirmationModal.vue'
import RemoveTeamMemberModal from '@/components/NTHS/RemoveTeamMemberModal.vue'
import RemoveMemberConfirmation from '@/views/NTHS/RemoveMemberConfirmation.vue'
import EssayHelpModal from '@/views/DashboardView/StudentDashboard/EssayHelpModal.vue'
import StartCollegeSessionModal from '@/views/DashboardView/StudentDashboard/StartCollegeSessionModal.vue'

type AppModalChild = {
  onAccept?: () => void
  onCancel?: () => void
}

defineOptions({
  components: {
    ModalTemplate,
    RejoinSessionModal,
    ConfirmModal,
    SubjectSelectionModal,
    ReferralModal,
    VolunteerOnboardingModal,
    ReportSessionModal,
    CreateTeacherClassModal,
    TeacherClassCodeModal,
    CreateAndEditAssignmentModal,
    StudentCompletionModal,
    EditTeacherClassModal,
    RemoveAssignmentConfirmationModal,
    BecomeAVolunteerModal,
    VerificationAppModal,
    DeleteAccountConfirmationModal,
    RemoveTeamMemberModal,
    RemoveMemberConfirmation,
    EssayHelpModal,
    StartCollegeSessionModal,
  },
})

const {
  component: modalComponent,
  modalTemplateProps: modalData,
  componentProps: modalComponentProps,
  showCount,
} = storeToRefs(useAppModalStore())

const enableAccept = ref(false)
const child = useTemplateRef<AppModalChild>('AppModalChild')

const modalComponentName = computed(() =>
  modalComponent.value && typeof modalComponent.value !== 'string'
    ? modalComponent.value.name
    : undefined
)

onMounted(() => {
  // Enable the accept button by default if this is
  // an alert modal or we have explicitly set to enable the button.
  enableAccept.value =
    modalData.value.enableAccept || !!modalData.value.alertModal
})

function onCancel() {
  child.value?.onCancel?.()
}

function onAccept() {
  child.value?.onAccept?.()
}

function onEnableAccept(value: boolean) {
  enableAccept.value = value
}
</script>
