<script setup lang="ts">
import { ref, computed, watchEffect } from 'vue'
import type { DailyModeId, ModeId } from './game/modes'
import { useTheme } from './composables/useTheme'
import { loadActiveMode, saveActiveMode, loadVersusIdentity, saveVersusName } from './storage/storage'
import { versusServerUrl } from './versus/config'
import { normalizeCode, randomCode, type ErrorCode } from './versus/protocol'
import AppHeader from './components/AppHeader.vue'
import HelpModal from './components/HelpModal.vue'
import InfoModal from './components/InfoModal.vue'
import VersusMenu from './components/versus/VersusMenu.vue'
import DailyGame from './views/DailyGame.vue'
import VersusGame from './views/VersusGame.vue'

const theme = useTheme()
const versusUrl = versusServerUrl()

const lastDaily = ref<DailyModeId>(loadActiveMode())
const activeMode = ref<ModeId>(lastDaily.value)
const showHelp = ref(false)
const showInfo = ref(false)
const dailyRef = ref<InstanceType<typeof DailyGame> | null>(null)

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

// The tab remembers which lobby it is in, so a refresh rejoins directly while a
// freshly opened invite link first asks for a name.
const ACTIVE_LOBBY_KEY = 'termo-pt-versus-lobby'
function rememberLobby(code: string | null) {
  try {
    if (code) sessionStorage.setItem(ACTIVE_LOBBY_KEY, code)
    else sessionStorage.removeItem(ACTIVE_LOBBY_KEY)
  } catch {
    // ignore
  }
}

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
  rememberLobby(code)
}

function exitVersus() {
  versus.value = null
  activeMode.value = lastDaily.value
  setUrlCode(null)
  rememberLobby(null)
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

// Invite links: ?versus=CODE
const linked = versusUrl ? normalizeCode(new URLSearchParams(location.search).get('versus') ?? '') : null
if (linked) {
  let rejoin = false
  try {
    rejoin = sessionStorage.getItem(ACTIVE_LOBBY_KEY) === linked
  } catch {
    // ignore
  }
  if (rejoin) enterVersus(linked, false)
  else menu.value = { code: linked }
}

// ---------------------------------------------------------------- modes

const modes = computed<ModeId[]>(() => (versusUrl ? ['termo', 'dueto', 'quarteto', 'versus'] : ['termo', 'dueto', 'quarteto']))

function changeMode(mode: ModeId) {
  if (mode === 'versus') {
    if (activeMode.value !== 'versus') menu.value = {}
    return
  }
  if (versus.value) exitVersus()
  saveActiveMode(mode)
  lastDaily.value = mode
  activeMode.value = mode
}
</script>

<template>
  <AppHeader
    :is-dark="theme.isDark.value"
    :current-mode="activeMode"
    :modes="modes"
    @toggle-theme="theme.toggle"
    @show-help="showHelp = true"
    @show-info="showInfo = true"
    @show-stats="dailyRef?.openStats()"
    @clear-game="dailyRef?.reset()"
    @change-mode="changeMode"
  />

  <VersusGame
    v-if="activeMode === 'versus' && versus && versusUrl && identity"
    :key="versus.attempt"
    :server-url="versusUrl"
    :code="versus.code"
    :create="versus.create"
    :player-id="identity.playerId"
    :name="identity.name"
    @leave="exitVersus"
    @failed="onVersusFailed"
  />
  <DailyGame v-else-if="activeMode !== 'versus'" ref="dailyRef" :key="activeMode" :mode="activeMode" />

  <VersusMenu
    v-if="menu && identity"
    :name="identity.name"
    :code="menu.code"
    :error="menu.error"
    @close="menu = null"
    @create="createLobby"
    @join="joinLobby"
  />
  <HelpModal v-if="showHelp" @close="showHelp = false" />
  <InfoModal v-if="showInfo" @close="showInfo = false" />
</template>
