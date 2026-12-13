<script setup lang="ts">
import { computed } from 'vue'
import type { LetterState } from '../engine/types'

const props = defineProps<{
  label: string
  states?: LetterState[]  // undefined = unguessed; one state per board
  wide?: boolean
  ariaLabel?: string
}>()

defineEmits<{
  press: []
}>()

const COLOR: Record<LetterState, string> = {
  correct: 'var(--color-correct)',
  present: 'var(--color-present)',
  absent: 'var(--color-absent)',
}

const isSplit = computed(() => props.states !== undefined && props.states.length > 1)

const singleState = computed<LetterState | undefined>(() => {
  if (!props.states || props.states.length !== 1) return undefined
  return props.states[0]
})

/**
 * One colour per board, painted as a single background with hard stops: 2 boards
 * left | right, 4 boards in quadrants (top-left, top-right, bottom-left,
 * bottom-right), any other count in vertical slices. Separate stacked boxes would
 * leave hairline seams where their edges meet at fractional key sizes.
 */
const splitStyle = computed(() => {
  if (!isSplit.value || !props.states) return undefined
  const c = props.states.map((s) => COLOR[s])
  if (c.length === 4) {
    // Clockwise from 12 o'clock: top-right, bottom-right, bottom-left, top-left.
    return { background: `conic-gradient(${c[1]} 0 25%, ${c[3]} 0 50%, ${c[2]} 0 75%, ${c[0]} 0)` }
  }
  const stops = c.map((color, i) => `${color} ${(i * 100) / c.length}% ${((i + 1) * 100) / c.length}%`)
  return { background: `linear-gradient(to right, ${stops.join(', ')})` }
})
</script>

<template>
  <button
    v-blur-on-click
    class="key"
    :class="[
      singleState ? `key--${singleState}` : '',
      { 'key--wide': wide, 'key--split': isSplit },
    ]"
    :style="splitStyle"
    :aria-label="ariaLabel"
    @click="$emit('press')"
    @mousedown.prevent
  >
    <span class="key-label">{{ label }}</span>
  </button>
</template>

<style scoped>
.key {
  height: clamp(32px, calc((100cqh - 18px) / 3), 58px);
  /* Shrinks freely: ten keys a row must fit the narrowest phones. */
  min-width: 0;
  padding: 0 2px;
  border-radius: 4px;
  background-color: var(--color-key-bg);
  color: var(--color-key-text);
  font-size: clamp(13px, calc((100cqh - 18px) / 3 * 0.34), 20px);
  font-weight: 700;
  text-transform: uppercase;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1 1 clamp(32px, calc((100cqh - 18px) / 3), 58px);
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 0.1s;
}

.key--wide {
  flex: 1.5 1 calc(clamp(32px, calc((100cqh - 18px) / 3), 58px) * 1.5);
  font-size: clamp(12px, calc((100cqh - 18px) / 3 * 0.28), 16px);
}

.key--correct {
  background-color: var(--color-correct);
  color: var(--color-tile-text);
}

.key--present {
  background-color: var(--color-present);
  color: var(--color-tile-text);
}

.key--absent {
  background-color: var(--color-absent);
  color: var(--color-tile-text);
}

.key:active {
  opacity: 0.8;
}

/* Split key: the board colours are its background (see splitStyle). */
.key--split {
  color: var(--color-tile-text);
}

.key-label {
  position: relative;
  z-index: 1;
}
</style>
