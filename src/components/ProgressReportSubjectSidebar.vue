<template>
  <div class="pr-sidebar">
    <h1 class="pr-sidebar__header">Subjects</h1>
    <v-select-legacy
      v-if="isDropdownMode"
      :options="subjectsMapped"
      :modelValue="getSelectedSubjectValue"
      :clearable="false"
      :searchable="false"
      @update:modelValue="handleSubjectChange"
      class="pr-sidebar__dropdown"
    >
      <template #option="subject">
        <div :key="subject.displayName" class="pr-sidebar__dropdown-container">
          <div
            class="pr-sidebar__subject--header pr-sidebar__subject--dropdown-item"
          >
            <img
              class="pr-sidebar__subject--icon"
              :src="subject.topicIconLink"
              :alt="`${subject.displayName} icon`"
            />
            <span class="pr-sidebar__subject--name">{{
              subject.displayName
            }}</span>
          </div>
          <span class="pr-sidebar__subject--grade"
            >{{ subject.overallGrade }}%</span
          >
        </div>
      </template>
    </v-select-legacy>

    <template v-else-if="subjectsMapped.length">
      <div
        v-for="subject in subjectsMapped"
        :key="subject.displayName"
        class="pr-sidebar__subject"
        data-testid="progress-report-subject"
        @click="handleSubjectChange(subject)"
      >
        <div class="pr-sidebar__subject--head">
          <img
            class="pr-sidebar__subject--icon"
            :src="subject.topicIconLink"
            :alt="`${subject.displayName} icon`"
          />
          <span class="pr-sidebar__subject--name">{{
            subject.displayName
          }}</span>
        </div>
        <div class="pr-sidebar__subject--tail">
          <activity-dot v-if="subject.totalUnreadReports > 0" />
          <span class="pr-sidebar__subject--grade" v-else
            >{{ subject.overallGrade }}%</span
          >
          <right-caret />
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { useSubjectsStore } from '@/stores/subjects'
import { useAppStore } from '@/stores/app'
import { useAppSidebarStore } from '@/stores/app/sidebar'
import type { ProgressReportOverviewSubjectStatPublic } from '@upchieve/api-contracts/progress-reports'
import type { SubjectWithTopicPublic } from '@/types/subjects'
import ActivityDot from '@/components/ActivityDot.vue'
import RightCaret from '@/assets/right-caret.svg'
import Case from 'case'

const props = withDefaults(
  defineProps<{
    subjectsToDisplay: ProgressReportOverviewSubjectStatPublic[]
    isDropdownMode?: boolean
  }>(),
  { isDropdownMode: false }
)

const route = useRoute()
const router = useRouter()
const { subjects } = storeToRefs(useSubjectsStore())
const { mobileMode } = storeToRefs(useAppStore())
const { collapse } = useAppSidebarStore()

const selectedSubject = ref<string | null>(null)

const initialSubject = Case.camel(String(route.params.subject ?? ''))
if (initialSubject) {
  selectedSubject.value = getSubject(initialSubject).displayName
}

const subjectsMapped = computed(() =>
  props.subjectsToDisplay.map((stat) => ({
    ...stat,
    ...subjects.value[stat.subject],
  }))
)

const getSelectedSubjectValue = computed(
  () => selectedSubject.value || getSubject(props.subjectsToDisplay[0].subject)
)

function getSubject(subject: string) {
  return subjects.value[subject]
}

function handleSubjectChange(
  subject: Pick<SubjectWithTopicPublic, 'name' | 'displayName'>
) {
  if (mobileMode.value) collapse()
  selectedSubject.value = subject.displayName
  router.replace(`/sessions/progress/${Case.kebab(subject.name)}`)
}
</script>

<style lang="scss" scoped>
.pr-sidebar {
  @include flex-container(column, $align-items: flex-start);
  background-color: $upchieve-white;
  border-radius: 11px;

  &__header {
    font-size: 16px;
    color: $c-soft-black;
    padding-left: 1em;
    font-weight: 400;
    margin: 1em 0;
  }

  &__dropdown {
    width: 100%;
    order: 1;

    &-container {
      @include flex-container(row, space-between, center);
      margin: 0.5em 0;
    }
  }

  &__subject {
    @include flex-container(row, space-between, center);
    width: 100%;
    padding: 1em;
    border-radius: 11px;
    margin-bottom: 1em;

    &:hover {
      background-color: $c-background-blue;
      cursor: pointer;
    }

    &--head {
      @include flex-container(row, initial, center);
    }

    &--tail {
      @include flex-container(row, space-between, center);
      width: 25%;
    }

    &--name {
      margin-left: 0.6em;
      font-weight: 500;
      margin-right: 1em;
    }

    &--icon {
      width: 30px;
    }

    &--grade {
      font-weight: 500;
    }

    &--dropdown-item {
      width: 100%;
      padding: 1em;
      border-radius: 11px;
    }
  }
}
</style>
