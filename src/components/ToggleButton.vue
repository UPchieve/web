<template>
  <label
    :class="className"
    tabindex="0"
    role="checkbox"
    @keydown.space.prevent="keyToggle"
  >
    <input
      data-testid="toggle-input"
      type="checkbox"
      class="v-switch-input"
      :name="name"
      :checked="value"
      :disabled="disabled"
      tabindex="-1"
      @change.stop="toggle"
    />
    <div class="v-switch-core" :style="coreStyle">
      <div class="v-switch-button" :style="buttonStyle" />
    </div>
    <template v-if="labels">
      <span class="v-switch-label v-left" :style="labelStyle" v-if="toggled">
        <slot name="checked">
          {{ labelChecked }}
        </slot>
      </span>
      <span class="v-switch-label v-right" :style="labelStyle" v-else>
        <slot name="unchecked">
          {{ labelUnchecked }}
        </slot>
      </span>
    </template>
  </label>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'

type ToggleColor = {
  checked?: string
  unchecked?: string
  disabled?: string
}
type ToggleSwitchColor = {
  checked?: string
  unchecked?: string
}
type ToggleLabels = {
  checked?: string
  unchecked?: string
}
type ToggleChangeEvent = {
  value: boolean
  tag: string | undefined
  srcEvent: Event
}

const DEFAULT_COLOR_CHECKED = '#16D2AA'
const DEFAULT_COLOR_UNCHECKED = '#F44747'
const DEFAULT_LABEL_CHECKED = 'on'
const DEFAULT_LABEL_UNCHECKED = 'off'
const DEFAULT_SWITCH_COLOR = '#fff'

const props = withDefaults(
  defineProps<{
    value?: boolean
    name?: string
    disabled?: boolean
    tag?: string
    sync?: boolean
    speed?: number
    color?: string | ToggleColor
    switchColor?: string | ToggleSwitchColor
    cssColors?: boolean
    labels?: boolean | ToggleLabels
    height?: number
    width?: number
    margin?: number
    fontSize?: number
  }>(),
  {
    value: false,
    disabled: false,
    sync: false,
    speed: 300,
    cssColors: false,
    labels: false,
    height: 22,
    width: 50,
    margin: 3,
  }
)

const emit = defineEmits<{
  input: [toggled: boolean]
  change: [event: ToggleChangeEvent]
}>()

const toggled = ref(!!props.value)

watch(
  () => props.value,
  (value) => {
    if (props.sync) {
      toggled.value = !!value
    }
  }
)

function px(value: number | string) {
  return `${value}px`
}

function translate(x: string, y: string) {
  return `translate(${x}, ${y})`
}

const className = computed(() => [
  'vue-js-switch',
  {
    toggled: toggled.value,
    disabled: props.disabled,
  },
])

const colorChecked = computed(() => {
  const { color } = props
  if (typeof color === 'object') {
    return color.checked ?? DEFAULT_COLOR_CHECKED
  }
  return color || DEFAULT_COLOR_CHECKED
})

const colorUnchecked = computed(() =>
  typeof props.color === 'object'
    ? (props.color.unchecked ?? DEFAULT_COLOR_UNCHECKED)
    : DEFAULT_COLOR_UNCHECKED
)

const colorCurrent = computed(() =>
  toggled.value ? colorChecked.value : colorUnchecked.value
)

const colorDisabled = computed(() =>
  typeof props.color === 'object'
    ? (props.color.disabled ?? colorCurrent.value)
    : colorCurrent.value
)

const coreStyle = computed(() => ({
  width: px(props.width),
  height: px(props.height),
  backgroundColor: props.cssColors
    ? undefined
    : props.disabled
      ? colorDisabled.value
      : colorCurrent.value,
  borderRadius: px(Math.round(props.height / 2)),
}))

const buttonRadius = computed(() => props.height - props.margin * 2)

const distance = computed(() => px(props.width - props.height + props.margin))

const switchColorCurrent = computed(() => {
  const { switchColor } = props
  if (typeof switchColor !== 'object') {
    return switchColor || DEFAULT_SWITCH_COLOR
  }
  return toggled.value
    ? (switchColor.checked ?? DEFAULT_SWITCH_COLOR)
    : (switchColor.unchecked ?? DEFAULT_SWITCH_COLOR)
})

const buttonStyle = computed(() => {
  const margin = px(props.margin)
  return {
    width: px(buttonRadius.value),
    height: px(buttonRadius.value),
    transition: `transform ${props.speed}ms`,
    transform: toggled.value
      ? translate(distance.value, margin)
      : translate(margin, margin),
    background: props.switchColor ? switchColorCurrent.value : undefined,
  }
})

const labelStyle = computed(() => ({
  lineHeight: px(props.height),
  fontSize: props.fontSize ? px(props.fontSize) : undefined,
}))

const labelChecked = computed(() =>
  typeof props.labels === 'object'
    ? (props.labels.checked ?? DEFAULT_LABEL_CHECKED)
    : DEFAULT_LABEL_CHECKED
)

const labelUnchecked = computed(() =>
  typeof props.labels === 'object'
    ? (props.labels.unchecked ?? DEFAULT_LABEL_UNCHECKED)
    : DEFAULT_LABEL_UNCHECKED
)

function keyToggle(event: KeyboardEvent) {
  // the key event happens whether the control is disabled or not
  // nothing should be done if disabled is true
  if (props.disabled) {
    return
  }

  toggle(event)
}

function toggle(event: Event) {
  const next = !toggled.value

  if (!props.sync) {
    toggled.value = next
  }

  emit('input', next)
  emit('change', {
    value: next,
    tag: props.tag,
    srcEvent: event,
  })
}
</script>

<style lang="scss" scoped>
.vue-js-switch {
  display: inline-block;
  position: relative;
  vertical-align: middle;
  user-select: none;
  font-size: 10px;
  cursor: pointer;

  .v-switch-input {
    opacity: 0;
    position: absolute;
    width: 1px;
    height: 1px;
  }

  .v-switch-label {
    position: absolute;
    top: 0;
    font-weight: 600;
    color: white;
    z-index: 1;

    &.v-left {
      left: 10px;
    }

    &.v-right {
      right: 10px;
    }
  }

  .v-switch-core {
    display: block;
    position: relative;
    box-sizing: border-box;

    outline: 0;
    margin: 0;

    transition:
      border-color 0.3s,
      background-color 0.3s;
    user-select: none;

    .v-switch-button {
      display: block;
      position: absolute;
      overflow: hidden;

      top: 0;
      left: 0;

      border-radius: 100%;
      background-color: #fff;
      z-index: 2;
    }
  }

  &.disabled {
    pointer-events: none;
    opacity: 0.6;
  }
}
</style>
