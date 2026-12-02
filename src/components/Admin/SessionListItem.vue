<template>
  <router-link :to="`/admin/sessions/${session._id}`" class="session-list-link">
    <div class="session-list-item">
      <div class="session-list-item__column">
        <span class="bold">{{ subTopicDisplayName }}</span>
        <span>{{ createdAt }}</span>
      </div>
      <span class="session-list-item__column">{{ status }}</span>
      <div class="session-list-item__column">
        <span>{{ messages }}</span>
      </div>
      <div class="session-list-item__column">
        <span>{{ session.studentFirstName }}</span>
      </div>
      <div class="session-list-item__column">
        <span>{{ studentRating }}</span>
      </div>
      <div class="session-list-item__column">
        <span>{{
          session?.volunteerFirstName
            ? `${session?.volunteerFirstName} (Coach)`
            : '-'
        }}</span>
      </div>
    </div>
    <session-flags :flags="session.reviewReasons" />
  </router-link>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import type {
  AdminFilteredSessionsPublic,
  SessionsToReviewPublic,
} from '@upchieve/api-contracts/sessions'
import { dayjs } from '@/utils/time-utils'
import { useSubjectsStore } from '@/stores/subjects'
import SessionFlags from './SessionFlags.vue'

type AdminListSession = Pick<
  SessionsToReviewPublic,
  | '_id'
  | 'createdAt'
  | 'endedAt'
  | 'totalMessages'
  | 'subTopic'
  | 'studentFirstName'
  | 'volunteerFirstName'
  | 'reviewReasons'
  | 'studentRating'
> & {
  volunteer?:
    | SessionsToReviewPublic['volunteer']
    | AdminFilteredSessionsPublic['volunteer']
  volunteerEmail?: string
}

defineOptions({ name: 'SessionListItem' })

const props = defineProps<{
  session: AdminListSession
}>()

const { subjects } = storeToRefs(useSubjectsStore())

const pluralize = (num: number) => (num === 1 ? '' : 's')

const createdAt = computed(() =>
  dayjs(props.session.createdAt).format('l, h:mm a')
)

const status = computed(() => {
  const isPaired = !!(props.session.volunteerEmail || props.session.volunteer)
  if (!props.session.endedAt) {
    return isPaired ? '✅ Paired, in progress' : '⌛ Student waiting'
  }
  return isPaired ? '✅ Paired, ended' : '❌ Not paired'
})

const messages = computed(() => {
  const numMsgs = props.session.totalMessages
  return `${numMsgs} message${pluralize(numMsgs)}`
})

const subTopicDisplayName = computed(
  () => subjects.value[props.session.subTopic]?.displayName
)

const studentRating = computed(() =>
  props.session.studentRating ? props.session.studentRating : '-'
)
</script>

<style lang="scss" scoped>
.session-list {
  &-item {
    display: flex;
    justify-content: space-between;
    text-decoration: none;
    color: $c-soft-black;

    &__column {
      flex-basis: 100px;
      text-align: left;
      flex-grow: 1;

      display: flex;
      flex-direction: column;
      justify-content: center;
    }
  }

  &-link {
    display: inline-block;
    width: 100%;
    padding: 20px 40px;

    &:hover {
      cursor: pointer;
      background-color: #fbfbfb;
      text-decoration: none;
    }
  }
}

.bold {
  font-weight: 600;
}
</style>
