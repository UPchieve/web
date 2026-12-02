<template>
  <form-page-template
    :layout="pageDetails?.backgroundLayout"
    :panelImg="pageDetails?.panelImage"
    hideLogo="true"
  >
    <FormErrors :errors="error ? [error] : []" />

    <form
      id="form"
      class="h-full form"
      :class="pageDetails?.classes"
      @submit.prevent="submitWithValidation.bind(pageDetails?.submitAction)"
      autocomplete="off"
    >
      <div
        class="uc-row el-gap"
        :class="row.classes"
        v-for="(row, i) in rows"
        :key="`${i}_${route.path}`"
      >
        <template v-for="(el, j) in row.elements">
          <component
            v-if="el.showIf ? el.showIf(form) : true"
            :key="`${i}-${j}_${route.path}`"
            :is="elementComponents[el.element] ?? el.element"
            :class="el.classes"
            :disabled="isDisabled(el)"
            v-bind="el.props"
            :model-value="fieldValue(el)"
            @update:model-value="(value: unknown) => setField(el, value)"
            @click="onClick(el)"
          >
            {{ el.content }}
          </component>
        </template>
      </div>
    </form>
    <loader v-if="isSubmitting" overlay />
  </form-page-template>
</template>

<script setup lang="ts">
import { computed, ref, watch, type Component } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import type { RouteLocationNormalizedLoaded } from 'vue-router'
import { useVuelidate } from '@vuelidate/core'
import CheckCircled from '@/assets/check-circled.svg?component'
import HeaderLogoTeal from '@/assets/logos/header-logo-teal.svg?component'
import UpdogCrying from '@/assets/updog-crying.svg?component'
import UpdogSmiling from '@/assets/updog-smiling.svg?component'
import FormCheckBox from '@/components/FormCheckBox.vue'
import FormEmail from '@/components/FormEmail.vue'
import FormInput from '@/components/FormInput.vue'
import FormPhoneInput from '@/components/FormPhoneInput.vue'
import FormErrors from '@/components/FormErrors.vue'
import FormPassword from '@/components/FormPassword.vue'
import FormSchoolSearch from '@/components/FormSchoolSearch.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import FormPageTemplate from '@/components/FormPageTemplate.vue'
import LineDivider from '@/components/LineDivider.vue'
import Loader from '@/components/Loader.vue'
import SsoButton from '@/components/SsoButton.vue'
import InternationalMessage from './InternationalMessage.vue'
import type {
  FormElement,
  PageDetail,
  SignUpFormData,
  SubmitButtonFormElement,
} from '@/services/SignUpService'

type PageDetails = PageDetail<never>
type SubmitAction = SubmitButtonFormElement<never>['submitAction']
type RowElement = FormElement | SubmitButtonFormElement<never>

const props = defineProps<{
  // Each sign-up service overloads getPageDetails on narrowed route types, so
  // no single route type fits all of them.
  getPageDetails: (to: never, from: never) => PageDetails | Promise<PageDetails>
}>()

const elementComponents: Partial<Record<FormElement['element'], Component>> = {
  FormCheckBox,
  FormEmail,
  FormInput,
  FormPhoneInput,
  FormPassword,
  FormSchoolSearch,
  FormSelect,
  LineDivider,
  SsoButton,
  InternationalMessage,
  'router-link': RouterLink,
  'check-circled': CheckCircled,
  'header-logo-teal': HeaderLogoTeal,
  'updog-crying': UpdogCrying,
  'updog-smiling': UpdogSmiling,
}

const route = useRoute()
const router = useRouter()
const v$ = useVuelidate()

const form = ref<Partial<SignUpFormData> & Record<string, unknown>>({})
const error = ref<string | null>(null)
const isSubmitting = ref(false)
const pageDetails = ref<PageDetails | null>(null)

const rows = computed(() =>
  (pageDetails.value?.rows ?? []).filter((row) => !!row)
)

const queryError = route.query.error
if (queryError) {
  error.value = String(queryError)
  delete route.query.error
}

loadPageDetails(router.currentRoute.value)

watch(router.currentRoute, (to, from) => {
  if (to.params?.reset) {
    for (const r of to.params.reset) {
      delete form.value[r]
      delete to.params[r]
      delete to.query[r]
    }
    delete to.params.reset
  }
  loadPageDetails(to, from)
})

async function submitWithValidation(submitAction: SubmitAction) {
  if (!(await v$.value.$validate())) {
    return
  }

  await submit(submitAction)
}

async function submit(submitAction: SubmitAction) {
  isSubmitting.value = true
  error.value = null

  try {
    // The page's own form data type is only known to its submit action.
    const [next, submitError] = await submitAction(getSubmitData() as never)
    if (submitError) {
      error.value = submitError
      return
    }

    if (next) {
      router.replace(next)
    }
  } catch {
    error.value = 'Unknown server error'
  } finally {
    isSubmitting.value = false
  }
}

function getSubmitData() {
  return {
    ...form.value,
    ...route.query,
    ...route.params,
  }
}

async function loadPageDetails(
  to: RouteLocationNormalizedLoaded,
  from?: RouteLocationNormalizedLoaded
) {
  pageDetails.value = await props.getPageDetails(to as never, from as never)
}

function isDisabled(el: RowElement) {
  if ('isDisabledOnInvalid' in el && el.isDisabledOnInvalid) {
    return v$.value.$error || !!v$.value.$silentErrors?.length
  }

  return false
}

function fieldName(el: RowElement) {
  const name = el.props?.name
  return typeof name === 'string' && name ? name : undefined
}

function fieldValue(el: RowElement) {
  const name = fieldName(el)
  return name ? form.value[name] : undefined
}

function setField(el: RowElement, value: unknown) {
  const name = fieldName(el)
  if (name) form.value[name] = value
}

function onClick(el: RowElement) {
  if (!('submitAction' in el) || !el.submitAction) return
  if (el.isDisabledOnInvalid) submitWithValidation(el.submitAction)
  else submit(el.submitAction)
}
</script>

<style lang="scss" scoped>
.form {
  max-width: 650px;
}

h1 {
  font-size: 24px;
  font-weight: 500;
}

h2 {
  font-size: 22px;
  font-weight: 500;
}

p {
  margin-bottom: 0;
}

.pre-wrap {
  white-space: pre-wrap;
}

.bold {
  font-weight: 500;
}

.el-gap {
  gap: 10px;
}

.el-gap-sm {
  gap: 4px;
}

.button-narrow {
  padding: 0 25px;
  min-width: 180px;
  width: fit-content;
}

.screen-narrow {
  max-width: 512px;
}

.updog {
  height: 185px;
}

.text-sm {
  font-size: 12px;
}
</style>
