<template>
  <button
    type="button"
    v-if="showDashboardRedesign"
    :data-testid="`${topic}-subject-card`"
    class="subject-card uc-row justify-center"
    @click="handleClick"
    :disabled="isDisabled || undefined"
  >
    <img :src="svgUrl" class="icon" aria-hidden="true" />
    <div class="uc-column justify-center items-start">
      <h2 class="title">{{ title }}</h2>
      <p class="metadata">{{ metadata }}</p>
    </div>
  </button>
  <div v-else class="SubjectCard" :data-testid="`${topic}-subject-card`">
    <template v-if="mobileMode">
      <component
        class="SubjectCard-icon"
        v-if="svgComponent"
        v-bind:is="svgComponent"
      />
      <img v-else :src="svgUrl" :alt="altImageText" class="SubjectCard-icon" />

      <div class="SubjectCard-mobile-column">
        <h2 class="SubjectCard-title">{{ title }}</h2>
        <hyperlink-button
          v-if="routeTo"
          primary
          data-testid="start-chat"
          :routeTo="routeTo"
          :disabled="isDisabled || undefined"
          >{{ buttonText }}</hyperlink-button
        >
        <hyperlink-button
          v-else
          primary
          data-testid="start-chat"
          @click="handleClick"
          :disabled="isDisabled || undefined"
          >{{ buttonText }}</hyperlink-button
        >
      </div>
    </template>

    <template v-else>
      <div class="SubjectCard-desktop-column">
        <component
          class="SubjectCard-icon"
          v-if="svgComponent"
          v-bind:is="svgComponent"
        />
        <img
          v-else
          :src="svgUrl"
          :alt="altImageText"
          class="SubjectCard-icon"
        />
        <h2 class="SubjectCard-title">{{ title }}</h2>
        <p class="SubjectCard-subtitle">{{ subtitle }}</p>
        <dropdown-list
          v-if="subtopics"
          :data-testid="`${title}-dropdown`"
          v-model="selectedSubtopic"
          class="SubjectCard-dropdown"
          disabledOption="Choose a subject"
          :options="subtopics"
          :optionDisplay="subtopicDisplayNames"
          :disabled="isDisabled || undefined"
        />
      </div>

      <hyperlink-button
        v-if="routeTo"
        primary
        data-testid="start-chat"
        :routeTo="routeTo"
        :disabled="isDisabled || undefined"
        >{{ buttonText }}</hyperlink-button
      >
      <large-button
        v-else
        primary
        data-testid="start-chat"
        @click="handleClick"
        :disabled="isDisabled || undefined"
        >{{ buttonText }}</large-button
      >
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, type Component } from 'vue'
import { storeToRefs } from 'pinia'
import { useUserStore } from '@/stores/user'
import { useAppModalStore } from '@/stores/app/modal'
import { useAppStore } from '@/stores/app'
import DropdownList from '@/components/DropdownList.vue'
import HyperlinkButton from '@/components/HyperlinkButton.vue'
import LargeButton from '@/components/LargeButton.vue'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'

defineOptions({ compatConfig: { COMPONENT_V_MODEL: false } })

const props = withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    svg?: string | Component
    topic?: string
    subtopics?: string[]
    subtopicDisplayNames?: Record<string, string>
    buttonText?: string
    routeTo?: string
    isDisabled?: boolean
  }>(),
  {
    subtitle: 'Join a chat room to start.',
    buttonText: 'Start a chat',
    isDisabled: false,
  }
)

const { mobileMode } = storeToRefs(useAppStore())
const { showDashboardRedesign } = storeToRefs(useUserStore())
const { show: showAppModal } = useAppModalStore()

const selectedSubtopic = ref('')

const metadata = computed(() => {
  const numSubtopics = props.subtopics?.length ?? 0
  const pluralization = numSubtopics === 1 ? '' : 's'
  return numSubtopics + ' Subject' + pluralization
})
const svgComponent = computed(() =>
  typeof props.svg === 'object' ? props.svg : null
)
const svgUrl = computed(() =>
  typeof props.svg === 'string' ? props.svg : undefined
)
const altImageText = computed(() => `${props.topic?.toLowerCase()} icon`)

function handleClick() {
  if (props.title === 'Invite Your Friends') {
    AnalyticsService.captureEvent(
      EVENTS.STUDENT_CLICKED_TO_GET_REFERRAL_LINK_CARD
    )
    showAppModal({
      component: 'ReferralModal',
      data: {
        svg: props.svg,
        showAccept: false,
      },
    })
  } else {
    showAppModal({
      component: 'SubjectSelectionModal',
      data: {
        backText: 'Dashboard',
        acceptText: 'Continue',
        topic: props.topic,
        title: props.title,
        subtopics: props.subtopics,
        subtopicDisplayNames: props.subtopicDisplayNames,
        svg: props.svg,
        preSelectedSubtopic: selectedSubtopic.value,
        subtitle:
          'Choose a subject so we can connect you with the right tutor.',
      },
    })
  }
}
</script>

<style lang="scss" scoped>
.subject-card {
  background: white;
  border: 1px solid #d8dee5;
  border-radius: 8px;
  padding: 16px;

  &:hover,
  &:focus {
    background: #f2fbf9;
    border-color: #16d2aa;
  }

  &[disabled] {
    background: #f1f3f6;
    border-color: #d8dee5;
  }
  .icon {
    height: 80px;
    margin-right: 16px;
    width: 80px;
  }

  .title {
    @include font-category('heading');
    font-weight: 600;
    margin: 0;
    padding: 0;
    text-align: start;
  }

  .metadata {
    @include font-category('helper-text');
    color: #565961;
    text-align: start;
    margin: 0;
  }
}

.SubjectCard {
  @include flex-container(row, flex-start);
  @include child-spacing(left, 24px);

  background: white;
  border-radius: 8px;
  padding: 16px;

  @include breakpoint-above('medium') {
    @include flex-container(column, space-between, center);
    @include child-spacing(left, 0);
    @include child-spacing(top, 32px);
    padding: 32px;
    padding-top: 24px;
  }
}

.SubjectCard-icon {
  width: 80px;
  height: 80px;
}

.SubjectCard-title {
  @include font-category('heading');
  margin: 0;
  padding: 0;
  text-align: left;

  @include breakpoint-above('medium') {
    @include font-category('display-small');
    white-space: nowrap;
  }
}

.SubjectCard-subtitle {
  @include font-category('body');
  color: $c-secondary-grey;
  margin: 0;
  padding: 0;
}

.SubjectCard-mobile-column {
  @include flex-container(column, center, flex-start);
  @include child-spacing(top, 8px);
}

.SubjectCard-desktop-column {
  @include flex-container(column, initial, center);
  @include child-spacing(top, 16px);

  .SubjectCard-subtitle {
    margin-top: 8px;
  }
}

.SubjectCard-dropdown {
  min-width: 260px;
}
</style>
