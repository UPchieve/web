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

<script>
import { mapState as mapPiniaState } from 'pinia'
import { useUserStore } from '@/stores/user'
import WebNotificationsModal from '@/components/WebNotificationsModal.vue'
import getNotificationPermission from '@/utils/get-notification-permission'
import LargeButton from '@/components/LargeButton.vue'

export default {
  name: 'WebNotificationsButton',
  components: { WebNotificationsModal, LargeButton },
  data() {
    return {
      showNotificationModal: false,
      isShowingNotificationButton: false,
    }
  },
  mounted() {
    this.handleNotificationButton()
  },
  computed: {
    ...mapPiniaState(useUserStore, ['user', 'isVolunteer']),
  },
  methods: {
    setShowNotificationModal(value) {
      this.showNotificationModal = value
    },
    handleNotificationButton() {
      // User is a volunteer who is not onboarded or approved
      if (this.isVolunteer && (!this.user.isOnboarded || !this.user.isApproved))
        return

      this.isShowingNotificationButton =
        getNotificationPermission() === 'default'
    },
  },
}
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
