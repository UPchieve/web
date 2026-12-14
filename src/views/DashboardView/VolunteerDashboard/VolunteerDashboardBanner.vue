<script lang="ts" setup>
import Wave from '@/assets/volunteer_dashboard_banner/banner_wave.svg'
import Dust from '@/assets/volunteer_dashboard_banner/dust.svg'
import StarIcon from '@/assets/volunteer_dashboard_banner/star.svg'
import { computed, reactive, ref, watch } from 'vue'
import { useVolunteerStore } from '@/stores/volunteer'
import { useAppStore } from '@/stores/app'
import { useElementSize } from '@vueuse/core'
import { clamp } from 'lodash-es'
import { plural } from '@/utils/plural'

const volunteerStore = useVolunteerStore()
const stats = computed(() => volunteerStore.stats)

/*
 * The banner has stardust in the background as pure décor,
 * but also a star for each ongoing (matched) session in the foreground.
 * On desktop, you can mouseover these stars and see a tooltip telling you
 * more information about the session.
 */
const starsContainer = ref<HTMLElement | null>(null)
const { width, height } = useElementSize(starsContainer)
// Stars grow with the session's duration: MIN_STAR_SIZE_PX when it starts,
// then 1px every 4 minutes, reaching MAX_STAR_SIZE_PX at an hour.
const MIN_STAR_SIZE_PX = 25
const MAX_STAR_SIZE_PX = 40
function starSizePx(durationMinutes: number): number {
  const pxPerMinute = 4
  return clamp(
    MIN_STAR_SIZE_PX + durationMinutes / pxPerMinute,
    MIN_STAR_SIZE_PX,
    MAX_STAR_SIZE_PX
  )
}
// always reserve room for the largest a star can get.
const maxStarSizeCss = `${MAX_STAR_SIZE_PX}px`
const STAR_LIMIT = 20
const MAX_TILT_DEGREES = 30
const STAR_COLORS = ['#19b299', '#c0a45f', '#4cc4e4', '#b281c1'] as const
type StarColor = (typeof STAR_COLORS)[number]
type StarStyle = {
  leftPct: number // 0-100%
  topPct: number // 0-100%
  tiltDegrees: number // -30deg - +30deg
  color: StarColor
}
type Star = {
  sessionId: string
  subjectDisplayName: string
  durationMinutes: number
  sizePx: number
  style: StarStyle
}

// this is here so we don't clutter the banner with stars in the rare event
// there's a ton of them at once for the amount of screen real estate available.
const visibleSessions = computed(() =>
  (stats.value?.activeSessions ?? []).slice(0, STAR_LIMIT)
)

/*
 * Each session's star style is generated once and cached by session ID,
 * so stars stay put when the stats refresh. then, we only recalculate
 * the stars when a new session is available or one of the existing ones
 * closes.
 */
const starStyles = reactive(new Map<string, StarStyle>())
watch(
  [visibleSessions, width, height],
  ([sessions]) => {
    // if we haven't gotten the size of the ref/container yet, quit early
    if (!width.value || !height.value) return

    const visibleIds = new Set(sessions.map((session) => session.id))
    for (const sessionId of starStyles.keys()) {
      if (!visibleIds.has(sessionId)) starStyles.delete(sessionId)
    }
    for (const session of sessions) {
      if (!starStyles.has(session.id)) {
        starStyles.set(session.id, generateStarStyle([...starStyles.values()]))
      }
    }
  },
  { immediate: true }
)

const stars = computed((): Star[] =>
  visibleSessions.value.flatMap((session) => {
    const style = starStyles.get(session.id)
    if (!style) return []
    return [
      {
        sessionId: session.id,
        subjectDisplayName: session.subjectDisplayName,
        durationMinutes: Math.max(session.durationMinutes, 1), // don't show duration as less than 1
        sizePx: starSizePx(session.durationMinutes),
        style,
      },
    ]
  })
)

function generateStarStyle(existing: StarStyle[]): StarStyle {
  const maxRepositionAttempts = 30
  let position = generateRandomPosition()
  for (
    let attempt = 0;
    attempt < maxRepositionAttempts &&
    existing.some((style) => overlaps(position, style));
    attempt++
  ) {
    position = generateRandomPosition()
  }
  return {
    ...position,
    tiltDegrees: (Math.random() * 2 - 1) * MAX_TILT_DEGREES,
    color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
  }
}

// Calculate the max star size as a percentage of each axis
const sizePctX = computed(() => (MAX_STAR_SIZE_PX / width.value) * 100)
const sizePctY = computed(() => (MAX_STAR_SIZE_PX / height.value) * 100)

function overlaps(
  a: { leftPct: number; topPct: number },
  b: { leftPct: number; topPct: number }
): boolean {
  // They overlap only if there's some overlap of BOTH x and y axes
  const horizontalOverlap = Math.abs(a.leftPct - b.leftPct) < sizePctX.value
  const verticalOverlap = Math.abs(a.topPct - b.topPct) < sizePctY.value
  return horizontalOverlap && verticalOverlap
}

function generateRandomPosition() {
  return {
    leftPct: Math.random() * (100 - sizePctX.value),
    topPct: Math.random() * (100 - sizePctY.value),
  }
}

const displayStats = computed(() => {
  const currentYear = new Date().getUTCFullYear()
  const studentsHelped = stats.value?.studentsServedThisYear
  const studentsHelpedFormatted: string | undefined = studentsHelped
    ? new Intl.NumberFormat('en-US').format(studentsHelped)
    : undefined
  return [
    {
      label: `students helped in ${currentYear}`,
      value: studentsHelpedFormatted,
    },
    { label: 'active sessions', value: stats.value?.ongoingSessions },
  ].filter((stat) => stat.value !== undefined)
})

const appStore = useAppStore()
const mobileMode = computed(() => appStore.mobileMode)
const prefersReducedMotion = computed(() => appStore.prefersReducedMotion)
</script>

<template>
  <div
    class="main"
    :class="{ 'main--animated': !prefersReducedMotion }"
    data-testid="volunteer-dashboard-banner"
  >
    <!--    The main background of the banner.-->
    <div class="background" />
    <!--    This is a lip at the bottom of the banner. It's there for shape only -->
    <Wave class="bottom-wave" />
    <!--    The stardust effect-->
    <Dust class="dust" />
    <!--    The content and the stars sit side by side in one row, so the stars-->
    <!--    (one per ongoing session) can never overlap the title or stats.-->
    <div class="foreground">
      <div class="content">
        <h1 class="title">Every session counts.</h1>
        <ul>
          <li
            v-for="(stat, index) in displayStats"
            :key="`stat-${index}`"
            :data-testid="`stat-${index}`"
          >
            <span class="stat-value">{{ stat.value }}</span>
            {{ stat.label }}
          </li>
        </ul>
      </div>
      <div class="stars-container" ref="starsContainer" v-if="!mobileMode">
        <TransitionGroup appear>
          <div
            v-for="star in stars"
            :key="star.sessionId"
            class="star-slot"
            :style="{
              top: star.style.topPct + '%',
              left: star.style.leftPct + '%',
            }"
          >
            <v-tooltip location="top" color="white">
              <div class="tooltip">
                <strong>{{ star.subjectDisplayName }}</strong>
                {{ star.durationMinutes }}
                {{ plural(star.durationMinutes, 'min') }} in session
              </div>
              <template v-slot:activator="{ props: activatorProps }">
                <StarIcon
                  v-bind="activatorProps"
                  class="star"
                  :style="{
                    rotate: `${star.style.tiltDegrees}deg`,
                    color: star.style.color, // the SVG's fill is currentColor
                    '--star-size': `${star.sizePx}px`,
                  }"
                />
              </template>
            </v-tooltip>
          </div>
        </TransitionGroup>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.main {
  --bgColor: #1b1e4b;
  --wave-height: 56px;
  --minBannerHeight: 150px;
  position: relative;
  isolation: isolate;

  @include breakpoint-below('medium') {
    --minBannerHeight: 80px;
  }
}

.background {
  background-color: var(--bgColor);
  min-height: var(--minBannerHeight);
  position: absolute;
  inset: 0 0 var(--wave-height);
}

.bottom-wave {
  width: 100%;
  height: var(--wave-height);
  position: absolute;
  left: 0;
  bottom: 0;
  display: block;
}

@keyframes dust-twinkling {
  0%,
  100% {
    opacity: 0.12;
  }
  50% {
    opacity: 0.9;
  }
}

.dust {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none; // purely decorative
}

// Animations only play when the user hasn't asked for reduced motion
.main--animated {
  .dust :deep(circle) {
    // The SVG already has animation timing defined inside of each `<circle>`
    animation-name: dust-twinkling;
    animation-timing-function: ease-in-out;
    animation-iteration-count: infinite;
  }

  .stars-container .star {
    animation: star-twinkling 4s infinite;
  }

  .v-enter-active,
  .v-leave-active {
    transition: opacity 0.6s ease;
  }

  .v-enter-from,
  .v-leave-to {
    opacity: 0;
  }
}

.foreground {
  position: relative; // above the 'absolute' layers
  display: flex;
}

.content {
  flex: 0 1 auto; // only as wide as the title needs
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 40px 40px var(--minBannerHeight);
  color: white;
  // --banner-overlap comes from the parent fyi
  padding: 40px 40px calc(var(--banner-overlap, 0px) + 40px);

  .title {
    @include font-category('display-large');
    font-weight: $font-weight-bold;
  }

  ul {
    list-style: none;
    display: flex;
    flex-direction: row;
    gap: 8px;
    padding: 0;

    li {
      border-radius: 12px;
      padding: 4px 12px;
      background-color: #ffffff1f;
      color: #cddffb;
      @include font-category('helper-text');

      .stat-value {
        color: white;
        font-weight: $font-weight-bold;
      }
    }
  }
}

.stars-container {
  --max-star-size: v-bind(maxStarSizeCss);

  // This is the allowable area for the stars to appear: all the space to the
  // right of the content.
  flex: 1;
  min-width: 0;
  position: relative; // the stars' top/left percentages are relative to this
  // Margin ensures that the randomly-assigned position doesn't ever have a star
  // sitting exactly on the edge/border of the banner background, nor behind
  // the dashboard cards that overlap the bottom of the banner.
  margin: var(--max-star-size);
  margin-bottom: calc(var(--banner-overlap, 0px) + var(--max-star-size));

  // Reserves the space for the largest a star can get, and is what fades in/out.
  .star-slot {
    position: absolute;
    width: var(--max-star-size);
    height: var(--max-star-size);
  }

  .star {
    display: block;
    width: var(--star-size);
    height: var(--star-size);
    // center the star in the space reserved for the largest size so that it can grow
    margin: calc((var(--max-star-size) - var(--star-size)) / 2);
    border-radius: 50%;
  }
}

.tooltip {
  display: flex;
  flex-direction: column;
}

@keyframes star-twinkling {
  0%,
  100% {
    transform: rotate(-3deg) scale(0.92);
    opacity: 0.7;
  }

  50% {
    transform: rotate(3deg) scale(1.04);
    opacity: 1;
  }
}
</style>
