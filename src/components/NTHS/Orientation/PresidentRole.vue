<script setup lang="ts">
import { ref } from 'vue'

const showTranscript = ref(false)
const answers = defineModel<Record<string, string>>({ required: true })
const questions = [
  {
    key: 'president-meeting',
    label: 'Monthly National President meeting',
    correct: 'Optional',
  },
  {
    key: 'office-hours',
    label: 'Weekly office hours with NTHS staff and student leads',
    correct: 'Optional',
  },
  { key: 'active-tutors', label: 'Get 3 active tutors', correct: 'Required' },
  {
    key: 'school-approval',
    label: 'Getting your school to approve NTHS as a club',
    correct: 'Optional',
  },
  { key: 'meetings', label: 'Host 4 chapter meetings', correct: 'Required' },
]
function answer(key: string, value: string) {
  answers.value = { ...answers.value, [key]: value }
}
</script>

<template>
  <div class="president-role">
    <section class="card" aria-labelledby="year-heading">
      <iframe
        class="video"
        src="https://player.vimeo.com/video/1251736624"
        title="NTHS president orientation: your role"
        allow="autoplay; fullscreen; picture-in-picture"
        referrerpolicy="strict-origin-when-cross-origin"
        allowfullscreen
      ></iframe>
      <button
        class="transcript-toggle"
        type="button"
        :aria-expanded="showTranscript"
        aria-controls="president-role-transcript"
        @click="showTranscript = !showTranscript"
      >
        <span>Read the transcript instead</span>
        <span
          class="transcript-arrow"
          :class="{ expanded: showTranscript }"
          aria-hidden="true"
          >⌄</span
        >
      </button>
      <div
        v-show="showTranscript"
        id="president-role-transcript"
        class="transcript"
      >
        <p>
          Hi, I'm Bailey, part of the NTHS team. Here's exactly what this job
          is, so you can make sure you're ready to take on the challenge.
        </p>
        <p>
          First, the real question. How much time does this take? Realistically,
          it's about 1 to 3 hours a week once your chapter is running. Some
          weeks are heavier, recruitment weeks especially. If that doesn't fit
          your schedule this semester, it's genuinely fine to wait for next
          year. There's no penalty for being honest with yourself here.
        </p>
        <p>
          Here's what's actually required. Your chapter becomes official once
          you have three active tutors. You also need to host at least four
          chapter meetings a year, in person or over Zoom. But our most
          successful chapters hold meetings every other week. Each chapter has
          to tutor at least 40 hours during the school year to renew their
          chapter status the following year. All tutoring for NTHS has to happen
          on UPchieve, a nonprofit that offers free tutoring for students across
          the US. That's it for requirements.
        </p>
        <p>
          Also good to know, there are two types of chapters, school-approved
          and community. Getting your school to officially approve NTHS as a
          club is a bonus. It unlocks meeting spaces and school announcements,
          but it is not required to run a chapter. Community chapters are a
          group of friends, teammates, or peers from school who meet outside the
          school building. No approval needed. There's also a monthly call where
          every president in the country connects, and weekly office hours with
          NTHS staff and student leads. Neither one is required, but the
          presidents who show up to office hours tend to recruit more members.
          Just something to keep in mind.
        </p>
        <p>
          You don't have to memorize any of this right now. You'll get reminders
          and see your goals on your chapter dashboard. Your job today is just
          to know the shape of the role and start recruiting. Last year,
          presidents like you recruited over 1,300 members that helped 15,000
          students get free tutoring. That started with one person deciding to
          try. If you're in, let's go figure out your first move.
        </p>
      </div>
      <h2 id="year-heading">Your year at a glance</h2>
      <div class="timeline" role="group" aria-label="Chapter year timeline">
        <svg
          viewBox="0 0 650 120"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M20 20 C95 20 95 104 165 104 S245 70 325 70 S435 68 490 62 S565 0 630 8"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          />
          <circle cx="20" cy="20" r="8" class="first" />
          <circle cx="165" cy="104" r="12" class="second" />
          <circle cx="325" cy="70" r="8" />
          <circle cx="490" cy="62" r="8" />
          <circle cx="630" cy="8" r="8" />
        </svg>
        <div class="milestones">
          <div><strong>Get set up</strong><span>30 min, one sitting</span></div>
          <div><strong>Get people to join</strong><span>21 days</span></div>
          <div><strong>Kickoff</strong><span>one meeting</span></div>
          <div>
            <strong>Keep it going</strong
            ><span>a bit each week till spring</span>
          </div>
          <div><strong>Party</strong><span>May</span></div>
        </div>
      </div>
      <div class="expectations">
        <div>
          <h3>Build a chapter with 3 active tutors</h3>
          <p>
            Recruit a Vice President or Co-President, plus at least 1 more
            member. Everyone needs to tutor at least 1 time on UPchieve this
            school year.
          </p>
        </div>
        <div>
          <h3>Log 40 tutoring hours this year</h3>
          <p>Chapters need to hit 40 tutoring hours to be in good standing.</p>
        </div>
        <div>
          <h3>Run 4 chapter meetings</h3>
          <p>
            Host a kickoff once you've recruited your members, then 3 more
            across the year. We've already written the guides and slides.
          </p>
        </div>
        <div class="optional">
          <h3>Optional: stay connected</h3>
          <p>
            Monthly president meeting on Zoom, weekly office hours and
            president's community. They're there if you want them.
          </p>
        </div>
      </div>
    </section>
    <section class="quiz" aria-labelledby="quiz-heading">
      <p class="eyebrow">Quick check</p>
      <h2 id="quiz-heading">Required or optional?</h2>
      <p>
        Tap your answer for all five. Nothing is scored. Answer all five to keep
        going.
      </p>
      <div class="questions">
        <div v-for="question in questions" :key="question.key" class="question">
          <div class="question-row">
            <span :id="`question-${question.key}`">{{ question.label }}</span>
            <div
              class="choices"
              role="group"
              :aria-labelledby="`question-${question.key}`"
            >
              <button
                v-for="choice in ['Required', 'Optional']"
                :key="choice"
                type="button"
                :aria-pressed="answers[question.key] === choice"
                :class="{ selected: answers[question.key] === choice }"
                @click="answer(question.key, choice)"
              >
                {{ choice }}
              </button>
            </div>
          </div>
          <p v-if="answers[question.key]" class="feedback" aria-live="polite">
            {{
              answers[question.key] === question.correct
                ? 'That’s right!'
                : `Not quite! This is ${question.correct.toLowerCase()}.`
            }}
          </p>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
.president-role {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.card,
.quiz {
  @include nths-card(20px);
}
.video {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  border: 0;
  border-radius: 6px;
}
.transcript-toggle {
  padding: 0;
  margin-top: 16px;
  border: 0;
  color: $c-nths-navy;
  background: transparent;
  cursor: pointer;
}
.transcript-arrow {
  display: inline-block;
  margin-left: 4px;
}
.transcript-arrow.expanded {
  transform: rotate(180deg);
}
.transcript {
  padding: 12px;
  margin-top: 12px;
  background: $c-nths-sky;
}
.transcript p + p {
  margin-top: 12px;
}
h2 {
  @include nths-card-title;
  margin: 28px 0 16px;
}
.timeline {
  margin: 20px 0 32px;
}
.timeline svg {
  width: 100%;
  height: 100px;
  color: $c-soft-black;
  overflow: visible;
}
.timeline circle {
  fill: white;
  stroke: currentColor;
  stroke-width: 2;
}
.timeline .first {
  fill: $upchieve-green;
}
.timeline .second {
  fill: #1852ca;
}
.milestones {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6px;
  text-align: center;
  font-size: 11px;
}
.milestones span {
  display: block;
  color: $c-secondary-grey;
  margin-top: 4px;
}
.expectations {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
h3 {
  font-size: 14px;
  font-weight: 600;
  margin: 0;
}
p {
  @include nths-page-subtitle;
  margin: 6px 0 0;
}
.optional {
  border-top: 1px solid $c-border-grey;
  padding-top: 20px;
}
.quiz h2 {
  margin: 10px 0;
}
.eyebrow {
  @include nths-quiet-eyebrow;
}
.questions {
  margin-top: 20px;
  padding: 12px;
  background: $c-nths-sky;
  border-radius: 8px;
}
.question {
  padding: 10px;
  background: white;
  border: 1px solid $c-border-grey;
  border-radius: 6px;
  margin-bottom: 8px;
}
.question:last-child {
  margin-bottom: 0;
}
.question-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  font-size: 13px;
}
.choices {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}
.choices button {
  min-height: 36px;
  border: 1px solid $c-border-grey;
  border-radius: 20px;
  padding: 6px 12px;
  color: $c-soft-black;
  background: white;
  cursor: pointer;
}
.choices button.selected {
  border-color: #1852ca;
  background: #e9f1ff;
}
.feedback {
  font-size: 12px;
}
@media (max-width: 600px) {
  .question-row {
    align-items: flex-start;
    flex-direction: column;
  }
  .choices button {
    min-height: 44px;
  }
  .milestones {
    font-size: 10px;
  }
}
</style>
