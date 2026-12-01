<script setup lang="ts">
import { computed } from 'vue'

const tutorCount = defineModel<number>({ required: true })
const hoursEach = computed(() => (40 / tutorCount.value).toFixed(1))
const effort = computed(() => {
  if (tutorCount.value === 3) return 'heavy lift'
  if (tutorCount.value <= 5) return 'doable'
  if (tutorCount.value <= 8) return 'comfortable'
  return 'easy'
})
</script>

<template>
  <div class="requirements">
    <p class="intro">
      Official vs. good standing: read on to learn what these terms mean.
    </p>
    <section class="card">
      <p class="eyebrow">Official</p>
      <h2>3 active tutors = official chapter</h2>
      <p>
        3 active tutors, including you, means you're an official NTHS chapter.
        Put it on your college apps!
      </p>
      <div class="active-tutor">
        <h3>An active tutor:</h3>
        <ol>
          <li>Signs up through your NTHS invite link</li>
          <li>Completes UPchieve tutor training &amp; certification</li>
          <li>Clears UPchieve safety screening</li>
          <li>Tutors at least once on UPchieve</li>
        </ol>
      </div>
      <p class="eyebrow">Good standing</p>
      <h2>40 chapter hours = good standing</h2>
      <p>
        Across the whole school year, your chapter needs 40 total tutoring
        hours. The more members you recruit, the fewer hours each member has to
        complete. Let's do the math.
      </p>
      <div class="calculator-row">
        <div class="calculator">
          <label class="eyebrow" for="tutor-count"
            >How many active tutors will your chapter have?</label
          >
          <p class="result" aria-live="polite">
            <strong>{{ hoursEach }} hours each</strong>
            <span class="effort">{{ effort }}</span>
          </p>
          <div class="slider-wrap">
            <span
              class="bubble"
              aria-hidden="true"
              :style="{ left: `${((tutorCount - 3) / 9) * 100}%` }"
              >{{ tutorCount }} tutors</span
            >
            <input
              id="tutor-count"
              v-model.number="tutorCount"
              type="range"
              autocomplete="off"
              min="3"
              max="12"
              step="1"
              :aria-valuetext="`${tutorCount} tutors, ${hoursEach} hours each`"
            />
          </div>
        </div>
        <div class="tip">
          <p>
            3 active tutors makes you official.<br />6 makes you sustainable.
          </p>
          <p>
            Aim for 6 and you'll clear both bars without stressing anyone out.
          </p>
        </div>
      </div>
    </section>
    <section class="card">
      <p class="eyebrow">Chapter type</p>
      <h2>Two pathways for chapters: School or Community</h2>
      <p>
        NTHS chapters do not need school approval, unless your school partners
        with UPchieve to provide students tutoring.
      </p>
      <p>
        <strong>School approved chapters:</strong> Need approval from school
        administration. It could help you recruit more members.
      </p>
      <p>
        <strong>Community chapters:</strong> No school advisor needed. Start one
        with peers at your community center, temple, church, or even just
        friends.
      </p>
      <p>
        While waiting for school approval, you can recruit 2 friends from your
        school to become an official community chapter. If your school denies
        your chapter request, stay a community chapter.
      </p>
    </section>
    <section class="card">
      <p class="eyebrow">Who can join</p>
      <h2>Requirements for members</h2>
      <ul>
        <li>🎓 Rising 9th grader or above.</li>
        <li>📈 GPA of 3.0 or higher, or no D's or F's in middle school.</li>
        <li>
          ✅ Able to pass at least one UPchieve subject certification. Subjects
          go from 6th grade math to essay feedback, so there's something for
          almost everyone.
        </li>
        <li>
          ❤️ Cares about helping other students. No tutoring experience needed.
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped lang="scss">
.requirements {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.intro {
  @include nths-page-subtitle;
  margin: -4px 0 0;
}
.card {
  @include nths-card(24px);
}
.eyebrow {
  @include nths-quiet-eyebrow;
  font-size: 11px;
}
h2 {
  @include nths-card-title;
  margin: 10px 0;
}
h3 {
  font-size: 14px;
  margin: 0;
}
p {
  @include nths-page-subtitle;
  margin: 10px 0 0;
}
.active-tutor {
  margin: 24px auto 32px;
  max-width: 480px;
}
.active-tutor h3 {
  text-align: center;
}
ol {
  margin: 12px 0 0;
  padding-left: 25px;
}
li {
  font-size: 14px;
  line-height: 1.5;
  margin-top: 10px;
}
.calculator-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-top: 20px;
}
.calculator,
.tip {
  padding: 16px;
  border-radius: 6px;
}
.calculator {
  background: $c-nths-sky;
}
.tip {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: $c-nths-cream;
}
.tip p:first-child {
  margin-top: 0;
}
.result {
  margin-top: 16px;
  font-size: 18px;
}
.effort {
  display: inline-block;
  margin-left: 8px;
  padding: 2px 8px;
  border: 1px solid $c-border-grey;
  border-radius: 12px;
  font-size: 11px;
}
.slider-wrap {
  position: relative;
  margin: 50px 8px 0;
}
.bubble {
  position: absolute;
  bottom: 28px;
  transform: translateX(-50%);
  padding: 3px 7px;
  border-radius: 4px;
  color: white;
  background: #1852ca;
  font-size: 11px;
  white-space: nowrap;
}
input[type='range'] {
  width: 100%;
  margin: 0;
  accent-color: #1852ca;
}
ul {
  list-style: none;
  padding: 0;
  margin: 12px 0 0;
}
@media (max-width: 600px) {
  .calculator-row {
    grid-template-columns: 1fr;
  }
  .bubble {
    bottom: 44px;
  }
}
</style>
