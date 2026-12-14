<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import type { EvaluatedLetter } from '../engine/types'
import { flipStep } from '../game/useGameSession'
import { openDefinition } from '../composables/useDefinition'
import Tile from './Tile.vue'

const emit = defineEmits<{ 'cursor-jump': [index: number] }>()

const props = defineProps<{
  letters?: EvaluatedLetter[]
  inputLetters?: string[]
  cursorIndex?: number
  wordLength: number
  shake?: boolean
  reveal?: boolean
  bounce?: boolean
  waiting?: boolean
}>()

function handleTileClick(index: number) {
  if (props.inputLetters !== undefined) {
    emit('cursor-jump', index)
  }
}

function getTileProps(index: number) {
  if (props.letters) {
    return {
      letter: props.letters[index].letter,
      state: props.letters[index].state,
      reveal: props.reveal,
      delay: index * flipStep(props.wordLength),
      bounce: props.bounce,
      bounceDelay: index * 100,
      isCursor: false,
    }
  }
  if (props.inputLetters !== undefined) {
    const char = props.inputLetters[index] ?? ''
    return {
      letter: char,
      state: char ? ('input' as const) : ('empty' as const),
      reveal: false,
      delay: 0,
      bounce: false,
      bounceDelay: 0,
      isCursor: index === props.cursorIndex,
    }
  }
  return {
    letter: '',
    state: 'empty' as const,
    reveal: false,
    delay: 0,
    bounce: false,
    bounceDelay: 0,
    isCursor: false,
    waiting: props.waiting,
  }
}

// ---------------------------------------------------------------- hold for the definition
// Press and hold a played row: after a short pause the tiles start wobbling one by one,
// left to right; when the last one joins in, the word's definition opens. Letterless rows
// (opponents mid-round) can't be held.

/** Whole hold, like a long press on phones. */
const HOLD_MS = 500
/** Nothing moves for this long, so taps and swipes don't wobble. */
const QUIET_MS = 100
/** The tiles pop for this long before the definition opens. */
const POP_MS = 200
/** Moving further than this cancels the hold. */
const SLOP_PX = 10

const holdable = computed(() => !!props.letters?.length && props.letters.every((l) => l.letter))
const phase = ref<'idle' | 'quiet' | 'hold' | 'done'>('idle')
let timers: ReturnType<typeof setTimeout>[] = []
let startX = 0
let startY = 0

function clearTimers() {
  timers.forEach(clearTimeout)
  timers = []
}

function holdStart(e: PointerEvent) {
  if (!holdable.value || e.button !== 0 || phase.value !== 'idle') return
  startX = e.clientX
  startY = e.clientY
  phase.value = 'quiet'
  timers.push(setTimeout(() => (phase.value = 'hold'), QUIET_MS))
  timers.push(
    setTimeout(() => {
      phase.value = 'done'
      timers.push(
        setTimeout(() => {
          phase.value = 'idle'
          const letters = props.letters!
          openDefinition(letters.map((l) => l.letter).join(''), letters.map((l) => l.state))
        }, POP_MS),
      )
    }, HOLD_MS),
  )
}

function holdCancel() {
  if (phase.value === 'idle' || phase.value === 'done') return
  clearTimers()
  phase.value = 'idle'
}

function holdMove(e: PointerEvent) {
  if (phase.value === 'idle') return
  if (Math.abs(e.clientX - startX) > SLOP_PX || Math.abs(e.clientY - startY) > SLOP_PX) holdCancel()
}

function onContextMenu(e: Event) {
  // A long press on a phone would open the browser's menu.
  if (holdable.value) e.preventDefault()
}

onUnmounted(clearTimers)

const rowStyle = computed(() => ({ '--hold-step': `${(HOLD_MS - QUIET_MS) / props.wordLength}ms` }))
</script>

<template>
  <div
    class="tile-row"
    :class="{
      shake,
      'tile-row--holdable': holdable,
      'tile-row--hold': phase === 'hold',
      'tile-row--done': phase === 'done',
    }"
    :style="rowStyle"
    @pointerdown="holdStart"
    @pointerup="holdCancel"
    @pointerleave="holdCancel"
    @pointercancel="holdCancel"
    @pointermove="holdMove"
    @contextmenu="onContextMenu"
  >
    <!-- The slot carries the hold animation, so a tile's own flip or bounce never replays. -->
    <span v-for="i in wordLength" :key="i - 1" class="tile-slot" :style="{ '--i': i - 1 }">
      <Tile v-bind="getTileProps(i - 1)" @click="handleTileClick(i - 1)" />
    </span>
  </div>
</template>

<style scoped>
.tile-row {
  display: flex;
  gap: var(--tile-gap);
}

.tile-slot {
  display: block;
}

.tile-row--holdable {
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
}

/* Each tile joins the wobble one step after the one before it. */
.tile-row--hold .tile-slot {
  animation: hold-wobble 80ms ease-in-out calc(var(--i) * var(--hold-step)) infinite alternate;
}

.tile-row--done .tile-slot {
  animation: pop 0.2s ease-out;
}

@media (prefers-reduced-motion: reduce) {
  .tile-row--hold .tile-slot {
    animation: hold-dim 1ms linear calc(var(--i) * var(--hold-step)) both;
  }

  .tile-row--done .tile-slot {
    animation: none;
  }
}
</style>
