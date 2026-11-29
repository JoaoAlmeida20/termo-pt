<script setup lang="ts">
import ModalOverlay from './ModalOverlay.vue'

defineProps<{
  title: string
  confirmLabel: string
  cancelLabel: string
}>()

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()
</script>

<template>
  <ModalOverlay @close="emit('cancel')">
    <h2 class="title">{{ title }}</h2>
    <div class="actions">
      <button v-blur-on-click class="btn btn--secondary" @click="emit('cancel')">{{ cancelLabel }}</button>
      <button v-blur-on-click class="btn btn--danger" @click="emit('confirm')">{{ confirmLabel }}</button>
    </div>
  </ModalOverlay>
</template>

<style scoped>
.title {
  text-align: center;
  font-size: 20px;
  margin: 8px 0 20px;
}

.actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.btn {
  padding: 12px;
  border-radius: 4px;
  font-size: 16px;
  font-weight: 700;
  text-transform: uppercase;
}

.btn--secondary {
  background: var(--color-key-bg);
  color: var(--color-key-text);
}

.btn--danger {
  background: var(--color-wrong);
  color: #fff;
}
</style>
