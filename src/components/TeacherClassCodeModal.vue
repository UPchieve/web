<template>
  <modal :closeModal="close">
    <div class="modal-container">
      <h1>Invite your students!</h1>
      <div class="copy-code">
        <h2>Class Code</h2>
        <p>
          Students can visit <b>app.upchieve.org/join-class</b> and enter their
          code:
        </p>
      </div>
    </div>
    <h1>{{ code }}</h1>
    <div class="modal-container">
      <h2>Class Link</h2>
      <p>
        Share this link with your students; they can sign up or log in to join
        your class.
      </p>
      <div class="link-container">
        <div class="copy-link">
          https://app.upchieve.org/join-class/{{ code }}
        </div>
        <button type="button" @click="copyURL" class="link-text">
          <LinkUnion /><span>{{ copyMessage }}</span>
        </button>
      </div>
    </div>
  </modal>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useClipboard } from '@vueuse/core'
import { useAppModalStore } from '@/stores/app/modal'
import Modal from '@/components/Modal.vue'
import LinkUnion from '@/assets/LinkUnion.svg'

const props = defineProps<{
  modalData: { code: string }
}>()

const { hide: hideAppModal } = useAppModalStore()
const { copy } = useClipboard()

const code = props.modalData.code
const copyMessage = ref('Copy Link')

function close() {
  hideAppModal()
}

function copyURL() {
  copyMessage.value = 'Copied'
  copy(`https://app.upchieve.org/join-class/${code}`)
  setTimeout(() => {
    copyMessage.value = 'Copy Link'
  }, 3000)
}
</script>

<style lang="scss" scoped>
.class-link {
  text-align: left;
}

.class-link p {
  font-weight: 500;
}

.link-container {
  @include flex-container(row, space-between);
}

.copy-link {
  border: 1px solid #d8dee5;
  border-radius: 12px;
  padding: 12px;
  width: 400px;
}

.copy-link button {
  white-space: nowrap;
  color: #1855d1;
  align-items: center;
  font-size: 14px;
}

.copy-link button:hover {
  color: #2d2d2d;
}

.copy-code {
  margin-top: 16px;
}

.link-text span {
  display: inline-block;
  width: 80px;
  text-align: left;
  margin-left: 5px;
}

.modal-container {
  text-align: left;
}

.modal-container h1 {
  font-size: 24px;
}

.modal-container h2 {
  font-size: 20px;
}

.modal-container p {
  color: #77778b;
}
</style>
