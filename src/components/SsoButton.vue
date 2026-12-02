<template>
  <button
    type="button"
    class="uc-form-button sso"
    @click.prevent="$emit('click')"
  >
    <google-logo v-if="useGoogle" class="logo" />
    <clever-logo v-if="useClever" class="logo" />
    <img
      v-if="useClassLink"
      src="@/assets/classlink_logo.png"
      class="logo logo--img"
    />
    {{ buttonText }}
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import GoogleLogo from '@/assets/google_logo.svg'
import { SsoProvider } from '@/services/SsoService'
import CleverLogo from './CleverLogo.vue'

const props = defineProps<{
  buttonText?: string
  ssoMethod?: SsoProvider
}>()

defineEmits<{ click: [] }>()

const useGoogle = computed(() => props.ssoMethod === SsoProvider.GOOGLE)
const useClever = computed(() => props.ssoMethod === SsoProvider.CLEVER)
const useClassLink = computed(() => props.ssoMethod === SsoProvider.CLASSLINK)
</script>

<style lang="scss" scoped>
.logo {
  margin-right: 0.4em;
  height: 100%;
  &--img {
    height: 30px;
    width: 30px;
  }
}
</style>
