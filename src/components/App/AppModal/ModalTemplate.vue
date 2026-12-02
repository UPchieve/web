<template>
  <div
    class="ModalTemplate"
    ref="modalTemplateContainer"
    role="dialog"
    data-testid="modal-dialog"
    aria-modal="true"
    :aria-labelledby="titleId"
    :class="{ 'ModalTemplate--important': important }"
    @click="closeModal"
    @keydown="checkKeyEvent"
  >
    <div v-if="mobileMode" class="ModalTemplate-header">
      <div
        class="ModalTemplate-header-close-button"
        @click="handleCancel"
        v-if="!hasNoEscape"
      >
        <arrow-icon class="icon" />
        <p>{{ backText }}</p>
      </div>
    </div>

    <div class="ModalTemplate-form">
      <slot />

      <template v-if="!mobileMode && showTemplateButtons">
        <div class="ModalTemplate-separator" v-if="showSeparator" />
        <div class="ModalTemplate-buttons">
          <large-button
            v-if="!alertModal"
            @click="handleCancel"
            :showArrow="false"
            >{{ backText }}</large-button
          >
          <!-- TODO: Also add an accept button on mobile. -->
          <large-button
            :variant="acceptButtonVariant ?? 'primary-blue'"
            :showArrow="false"
            @click="$emit('accept')"
            :disabled="!enableAccept ? true : null"
            v-if="showAccept"
            >{{ acceptText }}</large-button
          >
        </div>
      </template>

      <div class="ModalTemplate-form--bottom-padding" />
    </div>
  </div>
</template>

<script>
import { useId } from 'vue'
import { mapActions, mapState } from 'pinia'
import { useAppModalStore } from '@/stores/app/modal'
import { useAppStore } from '@/stores/app'
import LargeButton from '@/components/LargeButton.vue'
import ArrowIcon from '@/assets/arrow.svg'

const FOCUSABLE_ELEMENT_SELECTOR =
  'button:not([disabled]), [href], input:not([tabindex="-1"]), select, textarea, [tabindex]:not([tabindex="-1"])'

export default {
  components: { LargeButton, ArrowIcon },
  props: {
    acceptText: { type: String, default: 'Accept' },
    acceptButtonVariant: { type: String },
    backText: { type: String, default: 'Back' },
    enableAccept: Boolean,
    alertModal: Boolean,
    important: Boolean,
    showTemplateButtons: { type: Boolean, default: true },
    showSeparator: { type: Boolean, default: true },
    showAccept: { type: Boolean, default: true },
    modalComponentName: String,
  },
  emits: ['accept', 'cancel'],
  setup() {
    return { fallbackTitleId: useId() }
  },
  data() {
    return {
      titleId: undefined,
    }
  },
  beforeCreate() {
    this.opener = document.activeElement
  },
  mounted() {
    const body = document.querySelector('body')
    body.classList.add('disable-scroll')

    const container = this.$refs.modalTemplateContainer
    this.syncTitleId()
    // The heading can render after an async load or a ModalService update().
    this.titleObserver = new MutationObserver(this.syncTitleId)
    this.titleObserver.observe(container, { childList: true, subtree: true })

    const elemToFocusOn =
      container.querySelector('input[type="radio"]:checked') ??
      container.querySelectorAll(FOCUSABLE_ELEMENT_SELECTOR)[0]
    if (elemToFocusOn) elemToFocusOn.focus()
  },
  beforeUnmount() {
    this.titleObserver?.disconnect()
    const body = document.querySelector('body')
    body.classList.remove('disable-scroll')
    if (this.opener?.isConnected) {
      this.opener.focus()
    }
  },
  computed: {
    ...mapState(useAppStore, ['mobileMode']),
    hasNoEscape() {
      // TODO: Have this as a prop instead.
      return [
        'SessionErrorModal',
        'StudentOnboardingModal',
        'CreateAndEditAssignmentModal',
      ].includes(this.modalComponentName)
    },
  },
  methods: {
    ...mapActions(useAppModalStore, { hideAppModal: 'hide' }),
    syncTitleId() {
      const title =
        this.$refs.modalTemplateContainer?.querySelector('legend, h1, h2, h3')
      if (title) {
        title.id ||= this.fallbackTitleId
      }
      this.titleId = title?.id
    },
    handleCancel() {
      this.$emit('cancel')
      this.hideAppModal()
    },
    closeModal(event) {
      // users must interact with the modal button to close session related modals
      if (this.hasNoEscape) return
      const { key, target } = event
      if (key === 'Escape' || target.classList.contains('ModalTemplate')) {
        this.handleCancel()
      }
    },
    // Shift+Tab from any radio leaves its whole group, so the group counts as
    // the first stop when its first radio opens the list.
    isFirstStop(target, first) {
      if (target === first) return true
      return (
        target.type === 'radio' &&
        first.type === 'radio' &&
        !!target.name &&
        target.name === first.name
      )
    },
    checkKeyEvent(event) {
      // based on tab key trap at:
      // https://gist.github.com/JimSchofield/ec06d1f209799f5cd279f5683b178da4
      const { key } = event

      if (key === 'Escape') {
        // treat as a close event and exit early
        this.closeModal(event)
        return
      }

      const focusableList = this.$refs.modalTemplateContainer.querySelectorAll(
        FOCUSABLE_ELEMENT_SELECTOR
      )

      // escape early if only 1 or no elements to focus
      if (focusableList.length < 2 && event.key === 'Tab') {
        event.preventDefault()
        return
      }

      const last = focusableList.length - 1
      if (
        event.key === 'Tab' &&
        event.shiftKey === false &&
        event.target === focusableList[last]
      ) {
        event.preventDefault()
        focusableList[0].focus()
      } else if (
        event.key === 'Tab' &&
        event.shiftKey === true &&
        this.isFirstStop(event.target, focusableList[0])
      ) {
        event.preventDefault()
        focusableList[last].focus()
      }
    },
  },
}
</script>

<style lang="scss" scoped>
$header-height: 80px;

.ModalTemplate {
  animation: slideUp 0.4s forwards;
  background: $c-information-blue;

  min-width: 100%;
  height: 100%;
  max-width: 100%;
  position: fixed;
  top: 0;
  left: 0;
  z-index: get-z('modal');

  text-align: center;

  &--important {
    background: $c-warning-orange;
  }

  @include breakpoint-above('medium') {
    animation: none;
    background: rgba(0, 0, 0, 0.4);
    padding: (get-app-header-height('medium') + 20px) 40px;
    display: flex;
    align-items: center;
  }
}

.ModalTemplate-header {
  @include flex-container(row);
  min-height: $header-height;
  padding: 22px;

  &-close-button {
    @include flex-container(row, initial, baseline);
    @include child-spacing(left, 8px);
    @include font-category('helper-text');
    color: white;
    cursor: pointer;
    align-items: center;

    .icon {
      fill: white;
      height: 16px;
      transform: rotateY(180deg);
    }
    & p {
      line-height: 1em;
      margin: 0;
    }
  }
}

.ModalTemplate-form {
  position: relative;
  animation: slideUp 0.6s forwards;
  background: white;
  border-radius: 40px 40px 0 0;

  width: 100%;
  height: calc(100% - #{$header-height});
  overflow: auto;

  padding: 40px 20px 0 20px;

  // Hack. Bottom padding does not get properly applied when the <slot> content
  // causes overflow. We get around it by applying this class to a final empty
  // <div>.
  &--bottom-padding {
    padding-top: 20px;
  }

  @include breakpoint-above('medium') {
    @include flex-container(column);
    @include child-spacing(top, 16px);

    animation: none;
    border-radius: 8px;
    box-shadow: 0px 0px 40px rgba(0, 0, 0, 0.04);

    max-width: 600px;
    max-height: 100vh;
    height: auto;

    margin: 0 auto;
    padding: 40px 40px 0 40px;

    &--bottom-padding {
      margin: 0;
      padding-top: 24px;
    }
  }
}

.ModalTemplate-separator {
  border: 1px solid $c-border-grey;
  width: 100%;
  height: 1px;
}

.ModalTemplate-buttons {
  @include flex-container(row, flex-end);
  @include child-spacing(left, 16px);
}

@keyframes slideUp {
  0% {
    transform: translateY(100%);
  }

  100% {
    transform: translateY(0);
  }
}
</style>
