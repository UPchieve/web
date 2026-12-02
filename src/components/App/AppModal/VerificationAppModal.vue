<script lang="ts" setup>
import { useAppModalStore } from '@/stores/app/modal'
import { VERIFICATION_METHOD } from '@/consts'
import { computed } from 'vue'
import { useUserStore } from '@/stores/user'
import VerificationModal from '@/components/Verification/VerificationModal.vue'

const userStore = useUserStore()

const modalStore = useAppModalStore()
const email = computed(() => userStore.user.email)
const showVerificationModal = computed(() => {
  return modalStore.isShown && modalStore.component === 'VerificationAppModal'
})
function closeModal() {
  modalStore.hide()
}
</script>

<template>
  <VerificationModal
    v-if="showVerificationModal"
    :close-modal="closeModal"
    :verification-method="VERIFICATION_METHOD.EMAIL"
    :phone-or-email-to-verify="email"
  />
</template>
