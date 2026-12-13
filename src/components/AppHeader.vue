<script setup lang="ts">
import { ref, nextTick, onMounted, onUnmounted } from 'vue'
import { RotateCcw, CircleQuestionMark, Info, ChevronDown, ChartNoAxesColumn, SlidersHorizontal, Sun, Moon, Check, X } from '@lucide/vue'
import type { ModeId } from '../game/modes'

const props = defineProps<{
  isDark: boolean
  currentMode: ModeId
  modes: ModeId[]
  /** Today's result, shown in the menu: a check when won, a cross when lost. */
  result: (mode: ModeId) => 'won' | 'lost' | null
}>()

const emit = defineEmits<{
  'toggle-theme': []
  'show-help': []
  'show-info': []
  'show-stats': []
  'show-settings': []
  'clear-game': []
  'change-mode': [ModeId]
}>()

const isDev = import.meta.env.DEV

const dropdownOpen = ref(false)
const selectorRef = ref<HTMLElement | null>(null)
const buttonRef = ref<HTMLButtonElement | null>(null)
const menuRef = ref<HTMLElement | null>(null)

function items(): HTMLElement[] {
  return Array.from(menuRef.value?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
}

async function toggleDropdown(e: MouseEvent) {
  dropdownOpen.value = !dropdownOpen.value
  // Opened from the keyboard: move focus into the menu.
  if (dropdownOpen.value && e.detail === 0) {
    await nextTick()
    const list = items()
    ;(list.find((el) => el.classList.contains('active')) ?? list[0])?.focus()
  }
}

function close(refocus = false) {
  dropdownOpen.value = false
  if (refocus) buttonRef.value?.focus()
}

function selectMode(mode: ModeId) {
  close()
  emit('change-mode', mode)
}

function onMenuKeydown(e: KeyboardEvent) {
  const list = items()
  const i = list.indexOf(document.activeElement as HTMLElement)
  if (e.key === 'Escape') {
    e.preventDefault()
    close(true)
  } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    const step = e.key === 'ArrowDown' ? 1 : -1
    list[(i + step + list.length) % list.length]?.focus()
  } else if (e.key === 'Tab') {
    close()
  }
}

function onDocumentClick(e: MouseEvent) {
  if (selectorRef.value && !selectorRef.value.contains(e.target as Node)) close()
}

onMounted(() => document.addEventListener('click', onDocumentClick))
onUnmounted(() => document.removeEventListener('click', onDocumentClick))
</script>

<template>
  <header class="header">
    <div class="header-side">
      <button v-if="isDev && currentMode !== 'versus' && currentMode !== 'treino'" v-blur-on-click class="icon-btn debug-btn" @click="$emit('clear-game')" aria-label="Debug: limpar jogo" title="Debug: limpar jogo">
        <RotateCcw :size="20" />
      </button>
      <button v-blur-on-click class="icon-btn" @click="$emit('show-help')" aria-label="Ajuda">
        <CircleQuestionMark :size="24" />
      </button>
      <button v-blur-on-click class="icon-btn" @click="$emit('show-info')" aria-label="Sobre">
        <Info :size="24" />
      </button>
    </div>

    <div ref="selectorRef" class="mode-selector" @keydown="dropdownOpen && onMenuKeydown($event)">
      <button
        ref="buttonRef"
        v-blur-on-click
        class="mode-btn"
        aria-haspopup="menu"
        :aria-expanded="dropdownOpen"
        @click="toggleDropdown"
      >
        {{ currentMode.toUpperCase() }}
        <ChevronDown class="chevron" :class="{ open: dropdownOpen }" :size="14" :stroke-width="3" />
      </button>
      <Transition name="dropdown">
        <div v-if="dropdownOpen" ref="menuRef" class="mode-dropdown" role="menu">
          <button
            v-for="m in props.modes"
            :key="m"
            v-blur-on-click
            class="dropdown-item"
            :class="{ active: m === currentMode }"
            role="menuitem"
            @click="selectMode(m)"
          >
            <span class="item-name">{{ m.toUpperCase() }}</span>
            <Check v-if="result(m) === 'won'" :size="16" :stroke-width="3" class="item-done" aria-label="Ganho hoje" />
            <X v-else-if="result(m) === 'lost'" :size="16" :stroke-width="3" class="item-done item-done--lost" aria-label="Perdido hoje" />
          </button>
        </div>
      </Transition>
    </div>

    <div class="header-side header-side--right">
      <button v-if="currentMode === 'treino'" v-blur-on-click class="icon-btn" @click="$emit('show-settings')" aria-label="Definições">
        <SlidersHorizontal :size="24" />
      </button>
      <button v-else-if="currentMode !== 'versus'" v-blur-on-click class="icon-btn" @click="$emit('show-stats')" aria-label="Estatísticas">
        <ChartNoAxesColumn :size="24" />
      </button>
      <button v-blur-on-click class="icon-btn" @click="$emit('toggle-theme')" aria-label="Tema">
        <Sun v-if="isDark" :size="24" />
        <Moon v-else :size="24" />
      </button>
    </div>
  </header>
</template>

<style scoped>
.header {
  width: 100%;
  max-width: 720px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 8px;
  height: 50px;
  border-bottom: 1px solid var(--color-header-border);
  flex-shrink: 0;
}

.header-side {
  display: flex;
  flex: 1 1 0;
}

.header-side--right {
  justify-content: flex-end;
}

.mode-selector {
  position: relative;
  flex-shrink: 0;
}

.mode-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  background: none;
  color: var(--color-text);
  font-size: clamp(18px, 5.6vw, 28px);
  font-weight: 700;
  letter-spacing: clamp(0.04em, 0.6vw, 0.1em);
  padding: 4px 6px;
  border-radius: 4px;
  line-height: 1;
}

.mode-btn:hover {
  opacity: 0.7;
}

.chevron {
  transition: transform 0.18s ease;
  flex-shrink: 0;
  margin-top: 2px;
}

.chevron.open {
  transform: rotate(180deg);
}

.mode-dropdown {
  position: absolute;
  top: calc(100% + 6px);
  left: 50%;
  translate: -50% 0;
  transform-origin: top center;
  background: var(--color-modal-bg);
  border: 1px solid var(--color-header-border);
  border-radius: 6px;
  overflow: hidden;
  z-index: 100;
  min-width: 160px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
}

.dropdown-enter-active {
  transition: opacity 0.16s ease-out, transform 0.16s ease-out;
}

.dropdown-leave-active {
  transition: opacity 0.1s ease-in, transform 0.1s ease-in;
}

.dropdown-enter-from,
.dropdown-leave-to {
  opacity: 0;
  transform: translateY(-4px) scaleY(0.96);
}

@media (prefers-reduced-motion: reduce) {
  .dropdown-enter-active,
  .dropdown-leave-active,
  .chevron {
    transition: none;
  }
}

/* Names stay centred; the done check sits in the right padding. */
.dropdown-item {
  position: relative;
  display: block;
  width: 100%;
  padding: 10px 32px;
  text-align: center;
  background: none;
  color: var(--color-text);
}

.item-name {
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.item-done {
  position: absolute;
  right: 10px;
  top: 50%;
  translate: 0 -50%;
  color: var(--color-correct);
}

.item-done--lost {
  color: var(--color-wrong);
}

.dropdown-item:hover,
.dropdown-item:focus-visible {
  background: var(--color-header-border);
}

.dropdown-item.active .item-name {
  color: var(--color-correct);
}

.icon-btn {
  background: none;
  color: var(--color-text);
  /* Narrower on small phones so the longest title (QUARTETO) still fits. */
  width: clamp(32px, 10vw, 40px);
  height: 40px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
}

.icon-btn:hover {
  opacity: 0.7;
}

.debug-btn {
  color: #e66;
}
</style>
