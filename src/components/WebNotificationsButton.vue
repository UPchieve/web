<template>
  <div v-if="isShowingNotificationButton">
    <large-button @click="() => setShowNotificationModal(true)" class="btn">
      Allow browser notifications
    </large-button>

    <web-notifications-modal
      v-if="showNotificationModal"
      :closeModal="() => setShowNotificationModal(false)"
      :handleNotificationButton="handleNotificationButton"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useUserStore } from '@/stores/user'
import WebNotificationsModal from '@/components/WebNotificationsModal.vue'
import getNotificationPermission from '@/utils/get-notification-permission'
import LargeButton from '@/components/LargeButton.vue'

const { user, isVolunteer } = storeToRefs(useUserStore())

const showNotificationModal = ref(false)
const isShowingNotificationButton = ref(false)

function setShowNotificationModal(value: boolean) {
  showNotificationModal.value = value
}

function handleNotificationButton() {
  // User is a volunteer who is not onboarded or approved
  if (isVolunteer.value && (!user.value.isOnboarded || !user.value.isApproved))
    return

  isShowingNotificationButton.value = getNotificationPermission() === 'default'
}

onMounted(handleNotificationButton)
</script>

<style lang="scss" scoped>
.btn {
  background-color: $c-success-green;
  color: #fff;
  @include font-category('helper-text');
  font-weight: 500;
  border: none;

  &:hover {
    background-color: darken($c-success-green, 5%);
  }
}
</style>
