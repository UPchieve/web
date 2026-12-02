<template>
  <modal :close-modal="props.closeModal">
    <div class="join-class-modal">
      <form-errors v-if="errorMessage" :errors="[errorMessage]" />

      <h1>Join class</h1>

      <p>Have a teacher code? Join your class by entering the code below!</p>
      <FormInput
        class="mt-3"
        v-model="classCode"
        name="classCode"
        label="Class Code"
        placeholder="Class Code"
        :blur-event="EVENTS.STUDENT_ENTERED_CLASS_CODE"
        :is-required="askForClassCode"
        testid="input-class-code"
      />
      <button
        class="uc-form-button"
        type="submit"
        @click="addStudentToClass"
        :disabled="isDisabled"
        data-testid="button-submit"
      >
        Join Class
      </button>
    </div>
  </modal>
</template>

<script lang="ts" setup>
import { useUserStore } from '@/stores/user'
import { useRouter } from 'vue-router'
import { computed, ref } from 'vue'
import useVuelidate from '@vuelidate/core'
import Modal from '@/components/Modal.vue'
import FormInput from '@/components/FormInput.vue'
import FormErrors from '@/components/FormErrors.vue'
import NetworkService, { isNetworkError } from '@/services/NetworkService'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'
import { getResponseError } from '@/utils/error-utils'

const userStore = useUserStore()
const $router = useRouter()

const classCode = ref<string>('')
const gradeLevel = ref<string>(userStore.user?.gradeLevel)
const email = ref<string>(userStore.user?.email)

const errorMessage = ref<string>('')

const v$ = useVuelidate()
const isDisabled = computed(() => {
  return v$.value.$error || !!v$.value.$silentErrors?.length
})

const props = defineProps({
  closeModal: { type: Function, required: true },
})

async function addStudentToClass() {
  try {
    const response = await NetworkService.addStudentToClass({
      email: email.value,
      classCode: classCode.value,
      gradeLevel: gradeLevel.value,
    })

    if ('teacherClass' in response) {
      AnalyticsService.captureEvent(EVENTS.STUDENT_JOINED_CLASS, {
        classCode: classCode.value,
      })
      await $router.replace(`/classes/${response.teacherClass.id}`)
      return $router.go(0)
    }
  } catch (err) {
    const INPUT_ERROR_STATUS_CODE = 422
    if (isNetworkError(err) && err.status === INPUT_ERROR_STATUS_CODE) {
      errorMessage.value = `Invalid class code ${classCode.value}. Please double check the class code you have entered.`
    } else {
      errorMessage.value =
        getResponseError(err) ??
        'Something went wrong. Please refresh the page and try again.'
    }
  }
}

const askForClassCode = ref<boolean>(!classCode.value)
</script>
