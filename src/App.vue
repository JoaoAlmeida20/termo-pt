<script setup lang="ts">
import { ref, computed, watchEffect } from 'vue'
import { isDailyMode, type DailyModeId, type ModeId } from './game/modes'
import { startingMode, dailyStatus } from './game/progress'
import { getDateKey } from './engine/seed'
import { useTheme } from './composables/useTheme'
import { loadActiveMode, saveActiveMode, loadVersusIdentity, saveVersusName } from './storage/storage'
import { versusServerUrl } from './versus/config'
import { normalizeCode, randomCode, type ErrorCode } from './versus/protocol'
import AppHeader from './components/AppHeader.vue'
import HelpModal from './components/HelpModal.vue'
import ConfirmModal from './components/ConfirmModal.vue'
import DefinitionModal from './components/DefinitionModal.vue'
import { definitionTarget, closeDefinition } from './composables/useDefinition'
import ToastStack from './components/ToastStack.vue'
import AboutPage from './views/AboutPage.vue'
import VersusMenu from './components/versus/VersusMenu.vue'
import DailyGame from './views/DailyGame.vue'
import VersusGame from './views/VersusGame.vue'
import PracticeGame from './views/PracticeGame.vue'

const theme = useTheme()
const versusUrl = versusServerUrl()

const lastDaily = ref<DailyModeId>(startingMode(loadActiveMode()))
const activeMode = ref<ModeId>(lastDaily.value)
const showHelp = ref(false)
const dailyRef = ref<InstanceType<typeof DailyGame> | null>(null)
const versusRef = ref<InstanceType<typeof VersusGame> | null>(null)
const practiceRef = ref<InstanceType<typeof PracticeGame> | null>(null)

// ---------------------------------------------------------------- about page (?sobre)

const showAbout = ref(new URLSearchParams(location.search).has('sobre'))

function openAbout() {
  if (showAbout.value) return
  const url = new URL(location.href)
  url.searchParams.set('sobre', '')
  history.pushState({ about: true }, '', url.toString().replace('sobre=', 'sobre'))
  showAbout.value = true
}

function closeAbout() {
  // Opened in-app: go back so the browser's back button stays in sync.
  if (history.state?.about) history.back()
  else {
    const url = new URL(location.href)
    url.searchParams.delete('sobre')
    history.replaceState(null, '', url)
    showAbout.value = false
  }
}

window.addEventListener('popstate', () => {
  showAbout.value = new URLSearchParams(location.search).has('sobre')
})

watchEffect(() => {
  const appEl = document.getElementById('app')
  if (appEl) appEl.dataset.mode = activeMode.value
})

// ---------------------------------------------------------------- versus

interface VersusTarget {
  code: string
  create: boolean
  /** Remounts VersusGame for every new attempt. */
  attempt: number
}

const identity = ref(versusUrl ? loadVersusIdentity() : null)
const versus = ref<VersusTarget | null>(null)
const menu = ref<{ code?: string; error?: string } | null>(null)
let attempts = 0

function setUrlCode(code: string | null) {
  const url = new URL(location.href)
  if (code) url.searchParams.set('versus', code)
  else url.searchParams.delete('versus')
  history.replaceState(null, '', url)
}

function enterVersus(code: string, create: boolean) {
  versus.value = { code, create, attempt: ++attempts }
  activeMode.value = 'versus'
  menu.value = null
  setUrlCode(code)
}

function exitVersus() {
  versus.value = null
  activeMode.value = lastDaily.value
  setUrlCode(null)
}

const FAILURE_TEXT: Partial<Record<ErrorCode, string>> = {
  'not-found': 'Essa sala não existe (ou já fechou).',
  full: 'Essa sala está cheia.',
  replaced: 'Entraste nesta sala noutro separador.',
  version: 'Há uma versão nova do jogo. Recarrega a página.',
}

function onVersusFailed(code: ErrorCode, message: string) {
  const target = versus.value
  if (!target) return
  if (code === 'code-taken' && target.create) {
    enterVersus(randomCode(), true)
    return
  }
  exitVersus()
  menu.value = { code: target.code, error: FAILURE_TEXT[code] ?? message }
}

function createLobby(name: string) {
  saveVersusName(name)
  identity.value = loadVersusIdentity()
  enterVersus(randomCode(), true)
}

function joinLobby(code: string, name: string) {
  saveVersusName(name)
  identity.value = loadVersusIdentity()
  enterVersus(code, false)
}

// Invite links (?versus=CODE) join straight away with the saved name, which can
// be changed in the lobby. If the join fails, the menu opens with the reason.
const linked = versusUrl ? normalizeCode(new URLSearchParams(location.search).get('versus') ?? '') : null
if (linked) enterVersus(linked, false)

// ---------------------------------------------------------------- modes

const modes = computed<ModeId[]>(() => [
  'termo',
  'dueto',
  'quarteto',
  'sortido',
  ...(versusUrl ? (['versus'] as const) : []),
  // Playground for any shape, `npm run dev` only.
  ...(import.meta.env.DEV ? (['treino'] as const) : []),
])

/** Mode switch waiting for "leave the match?" confirmation. */
const pendingMode = ref<DailyModeId | 'treino' | null>(null)

function changeMode(mode: ModeId) {
  if (mode === 'versus') {
    if (activeMode.value !== 'versus') menu.value = {}
    return
  }
  if (versus.value && versusRef.value?.inMatch) {
    pendingMode.value = mode
    return
  }
  switchToDaily(mode)
}

/** Leaves versus (if in it) for a daily mode, or for the dev playground (not remembered). */
function switchToDaily(mode: DailyModeId | 'treino') {
  pendingMode.value = null
  if (versus.value) exitVersus()
  if (mode !== 'treino') {
    saveActiveMode(mode, getDateKey())
    lastDaily.value = mode
  }
  activeMode.value = mode
}

saveActiveMode(lastDaily.value, getDateKey())

function result(mode: ModeId): 'won' | 'lost' | null {
  if (!isDailyMode(mode)) return null
  const s = dailyStatus(mode)
  return s === 'won' || s === 'lost' ? s : null
}
</script>

<template>
  <AppHeader
    :is-dark="theme.isDark.value"
    :current-mode="activeMode"
    :modes="modes"
    :result="result"
    @toggle-theme="theme.toggle"
    @show-help="showHelp = true"
    @show-info="openAbout"
    @show-stats="dailyRef?.openStats()"
    @show-settings="practiceRef?.openSettings()"
    @clear-game="dailyRef?.reset()"
    @change-mode="changeMode"
  />

  <VersusGame
    v-if="activeMode === 'versus' && versus && versusUrl && identity"
    ref="versusRef"
    :key="versus.attempt"
    :server-url="versusUrl"
    :code="versus.code"
    :create="versus.create"
    :player-id="identity.playerId"
    :name="identity.name"
    @leave="exitVersus"
    @failed="onVersusFailed"
  />
  <PracticeGame v-else-if="activeMode === 'treino'" ref="practiceRef" />
  <DailyGame
    v-else-if="activeMode !== 'versus'"
    ref="dailyRef"
    :key="activeMode"
    :mode="activeMode"
    @change-mode="changeMode"
  />

  <VersusMenu
    v-if="menu && identity"
    :name="identity.name"
    :code="menu.code"
    :error="menu.error"
    @close="menu = null"
    @create="createLobby"
    @join="joinLobby"
  />
  <HelpModal v-if="showHelp" :mode="activeMode" @close="showHelp = false" />
  <AboutPage v-if="showAbout" @close="closeAbout" />
  <ConfirmModal
    v-if="pendingMode"
    title="Sair da partida?"
    confirm-label="Sair"
    cancel-label="Ficar"
    @confirm="switchToDaily(pendingMode)"
    @cancel="pendingMode = null"
  />
  <!-- Above any other modal (e.g. opened from the results); closes on its own. -->
  <DefinitionModal
    v-if="definitionTarget"
    :word="definitionTarget.word"
    :states="definitionTarget.states"
    @close="closeDefinition"
  />
  <ToastStack />
</template>
