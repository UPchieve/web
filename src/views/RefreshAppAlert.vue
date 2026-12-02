<template>
  <div data-testid="refresh-app-alert">
    <ion-alert
      v-if="newServerVersionAvailable"
      :is-open="newServerVersionAvailable"
      header="New version of UPchieve available!"
      message="Upgrade now to get the latest version."
      :buttons="buttons"
      class="refresh-alert"
      data-testid="refresh-app-ion-alert"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { IonAlert } from '@ionic/vue'
import VersionService from '@/services/VersionService'
import { useAppStore } from '@/stores/app'

const appStore = useAppStore()
const { version } = storeToRefs(appStore)
const { setVersion } = appStore

const newServerVersionAvailable = ref(false)

const buttons = [
  {
    text: 'Not now',
    rol: 'cancel',
    cssClass: 'alert-button-cancel',
  },
  {
    text: 'Upgrade',
    rol: 'confirm',
    cssClass: 'alert-button-confirm',
    handler: () => {
      window.location.reload()
    },
  },
]

// TODO: Make this a header instead of modal.
async function getCurrentServerVersion() {
  const serverVersion = await VersionService.getCurrentServerVersion()
  if (!version.value) {
    if (serverVersion !== undefined) setVersion(serverVersion)
    return
  }

  if (serverVersion !== version.value) {
    newServerVersionAvailable.value = true
  }
}

onMounted(async () => {
  await getCurrentServerVersion()
  // every 10 minutes, check the current server version
  setInterval(
    () => {
      getCurrentServerVersion()
    },
    1000 * 60 * 10
  )
})
</script>

<style lang="scss">
%LargeButton {
  border: 1px solid rgba(0, 0, 0, 0); // for consistent button size
  border-radius: 20px;
  padding: 9px 23px; // subtracted 1px for border
  display: inline-flex;
}
.refresh-alert {
  .alert-button-group {
    padding-bottom: 20px;
  }
  .alert-button-confirm {
    @extend %LargeButton;

    background: $c-success-green;
    color: white;

    &:hover {
      background: darken($c-success-green, 5%);
      color: $c-background-grey;
    }

    &:disabled {
      background: $c-background-grey;
      color: $c-disabled-grey;
    }

    &--reverse {
      background: white;
      color: $c-success-green;
    }
  }
  .alert-button-cancel {
    @extend %LargeButton;

    background: white;
    border-color: $c-border-grey;
    color: $c-soft-black;

    &:hover {
      border-color: $c-soft-black;
    }

    &:disabled {
      background: $c-background-grey;
      border-color: $c-background-grey;
      color: $c-disabled-grey;
    }

    &--reverse {
      border-color: white;
    }
  }
}
</style>
