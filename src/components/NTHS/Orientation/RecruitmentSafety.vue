<script setup lang="ts">
import { computed } from 'vue'
import LargeButton from '@/components/LargeButton.vue'
import { NTHS_CODE_OF_CONDUCT_URL } from '@/services/NTHSGroupService'

const answers = defineModel<string[]>('answers', { required: true })
const checked = defineModel<boolean>('checked', { required: true })
const agreed = defineModel<boolean>('agreed', { required: true })

const options = [
  { id: 'school', label: 'Students at your school', correct: true },
  { id: 'friends', label: 'Your friends from outside school', correct: true },
  {
    id: 'nearby',
    label: 'Students at a nearby school who you actually know',
    correct: true,
  },
  {
    id: 'online',
    label: 'Someone who DMs you after seeing your post online',
    correct: false,
  },
  {
    id: 'friend',
    label: 'A friend of a friend, where you can name the friend',
    correct: true,
  },
]
const allCorrect = computed(() =>
  options.every(
    (option) => answers.value.includes(option.id) === option.correct
  )
)
function updateAnswer(id: string, selected: boolean) {
  answers.value = selected
    ? [...answers.value, id]
    : answers.value.filter((value) => value !== id)
  checked.value = false
}
</script>

<template>
  <div class="safety">
    <h2>1. Who you recruit</h2>
    <section class="rule">
      <p class="eyebrow">The most important rule</p>
      <h3>Only recruit people you already know in real life.</h3>
      <p>
        As an NTHS leader, you're building a real team. We want you to recruit
        widely but safely, so your chapter stays protected. Members don't have
        to go to your school but they do need to be someone you know in real
        life: sports teams, temple, your neighborhood.
      </p>
      <p><strong>Why?</strong></p>
      <ul>
        <li>
          NTHS requires <strong>face-to-face meetings</strong>, sharing emails,
          and other personally identifiable information.
        </li>
        <li>
          On platforms like Discord or Reddit, you can't verify who's really
          behind a profile.
        </li>
        <li>
          Bad actors can pose as students to get close to teenagers or steal
          information.
        </li>
      </ul>
      <div class="pii">
        <h4>What is PII?</h4>
        <p>
          Personally identifiable information: anything that points to who or
          where you are.
        </p>
        <ul>
          <li>
            <strong>Never share with strangers:</strong> full name, email,
            phone, school, address
          </li>
          <li>
            <strong>Fine to share:</strong> first name, grade, favorite subject
          </li>
        </ul>
      </div>
    </section>
    <section class="card" aria-labelledby="screening-title">
      <p class="eyebrow">Screening practice</p>
      <h3 id="screening-title">
        Which of these can be members of your chapter?
      </h3>
      <p>Select all that apply.</p>
      <div class="options">
        <label
          v-for="option in options"
          :key="option.id"
          class="option"
          :class="{
            correct: checked && option.correct && answers.includes(option.id),
            wrong: checked && !option.correct && answers.includes(option.id),
            missed: checked && option.correct && !answers.includes(option.id),
          }"
        >
          <input
            type="checkbox"
            :checked="answers.includes(option.id)"
            @change="
              updateAnswer(
                option.id,
                ($event.target as HTMLInputElement).checked
              )
            "
          />
          <span>{{ option.label }}</span>
          <span v-if="checked" class="result">{{
            option.correct
              ? answers.includes(option.id)
                ? 'Correct'
                : 'Missed'
              : answers.includes(option.id)
                ? 'Not quite'
                : ''
          }}</span>
        </label>
      </div>
      <LargeButton
        variant="secondary"
        :show-arrow="false"
        :disabled="!answers.length"
        @click="checked = true"
        >Check my answers</LargeButton
      >
      <p v-if="checked" aria-live="polite">
        {{
          allCorrect
            ? 'That’s right!'
            : 'Not quite! Review your answers and try again.'
        }}
      </p>
    </section>
    <h2>2. How you meet</h2>
    <section class="card">
      <p class="eyebrow">Meeting safety</p>
      <p>
        NTHS doesn't require an adult sponsor, so be intentional about keeping
        yourself and your members safe during meetings.
      </p>
      <ul class="meeting-list">
        <li>
          <strong>At school:</strong> follow your school's own rules for student
          meetings. Every school is different, so check what yours requires.
        </li>
        <li>
          <strong>Off campus:</strong> meet in public places like a library or
          coffee shop.
        </li>
        <li>
          <strong>Online:</strong> record the meeting and keep the recording
          private to your chapter.
        </li>
      </ul>
    </section>
    <section class="card">
      <p class="eyebrow">NTHS Code of Conduct</p>
      <p>
        Every NTHS president and member represents the organization, so it's
        important to act appropriately at all times.
      </p>
      <p>
        <a
          :href="NTHS_CODE_OF_CONDUCT_URL"
          target="_blank"
          rel="noopener noreferrer"
          >Review the NTHS Code of Conduct<span class="visually-hidden">
            (opens in a new tab)</span
          ></a
        >
      </p>
      <label class="option agreement"
        ><input v-model="agreed" type="checkbox" />
        <span>I agree to the NTHS Code of Conduct.</span></label
      >
      <p>
        If you ever experience something during NTHS that's unsafe, email
        <a href="mailto:nths@upchieve.org">nths@upchieve.org</a>. A real person
        on the UPchieve team reads every message.
      </p>
    </section>
    <p class="instruction">
      To continue: answer the screening practice correctly and tick the Code of
      Conduct box.
    </p>
  </div>
</template>

<style scoped lang="scss">
.safety {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
h2 {
  @include nths-card-title;
  margin: 0;
}
h3 {
  @include nths-card-title;
  margin: 8px 0 0;
}
h4 {
  font-size: 14px;
  margin: 0;
}
p {
  @include nths-page-subtitle;
  margin: 10px 0 0;
}
.eyebrow {
  @include nths-quiet-eyebrow;
  font-size: 11px;
}
.card {
  @include nths-card(20px);
}
.rule {
  @include nths-card(24px);
  background: $c-nths-cream;
  border-color: transparent;
}
ul {
  padding-left: 20px;
  margin: 10px 0 0;
}
li {
  font-size: 14px;
  line-height: 1.5;
  margin-top: 8px;
}
.pii {
  @include nths-card(16px);
  margin-top: 20px;
}
.options {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 18px 0;
}
.option {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 8px 12px;
  border: 1px solid $c-border-grey;
  border-radius: 20px;
  font-size: 14px;
}
.option input {
  flex: none;
}
.option.correct {
  border-color: $c-success-green;
  background: rgba($c-success-green, 0.08);
}
.option.wrong {
  border-color: $c-error-red;
}
.option.missed {
  border-color: $c-warning-orange;
}
.result {
  margin-left: auto;
  font-size: 12px;
}
.meeting-list {
  list-style: none;
  padding: 0;
}
.meeting-list li {
  padding: 12px;
  background: $c-nths-sky;
  border-radius: 6px;
}
.agreement {
  margin-top: 16px;
}
.instruction {
  margin: 0;
  font-weight: 500;
}
</style>
