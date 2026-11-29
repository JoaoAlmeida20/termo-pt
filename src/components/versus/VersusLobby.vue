<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { Check, Copy, Share2 } from '@lucide/vue'
import type { LobbyView, LobbySettings, PlayerView } from '../../versus/protocol'
import { LIMITS } from '../../versus/protocol'
import { inviteLink } from '../../versus/config'
import PlayerList from './PlayerList.vue'
import VersusSettings from './VersusSettings.vue'
import VersusActions from './VersusActions.vue'

const props = defineProps<{
  lobby: LobbyView
  me: PlayerView | null
}>()

const emit = defineEmits<{
  ready: [ready: boolean]
  configure: [settings: Partial<LobbySettings>]
  rename: [name: string]
  kick: [playerId: string]
  leave: []
}>()

const isHost = computed(() => props.me?.isHost ?? false)
const players = computed(() => props.lobby.players.filter((p) => p.role === 'player'))

// Name editing
const nameDraft = ref(props.me?.name ?? '')
watch(
  () => props.me?.name,
  (n) => {
    if (n && document.activeElement?.id !== 'versus-name') nameDraft.value = n
  },
)
function commitName() {
  const n = nameDraft.value.trim()
  if (n && n !== props.me?.name) emit('rename', n)
}

// Invite: the native share sheet on touch devices, copy elsewhere.
const link = computed(() => inviteLink(props.lobby.code))
const canShare = typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches
const copied = ref(false)
const linkInput = ref<HTMLInputElement | null>(null)
let copiedTimer: ReturnType<typeof setTimeout> | null = null

/** The Clipboard API needs a secure context (not plain http on the LAN): fall back to execCommand. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const input = linkInput.value
    if (!input) return false
    input.select()
    try {
      return document.execCommand('copy')
    } catch {
      return false
    } finally {
      input.setSelectionRange(0, 0)
      input.blur()
    }
  }
}
async function shareLink() {
  if (canShare) {
    try {
      await navigator.share({ title: 'Termo PT · Versus', url: link.value })
    } catch {
      // dismissed
    }
    return
  }
  if (!(await copyText(link.value))) {
    // nothing worked: leave the link selected for a manual copy
    linkInput.value?.select()
    return
  }
  copied.value = true
  if (copiedTimer) clearTimeout(copiedTimer)
  copiedTimer = setTimeout(() => (copied.value = false), 2000)
}
</script>

<template>
  <div class="lobby">
    <div class="room">
      <span class="room-label">Sala</span>
      <span class="room-code">{{ lobby.code }}</span>
    </div>
    <div class="invite">
      <input
        ref="linkInput"
        class="invite-link"
        :value="link"
        readonly
        aria-label="Ligação de convite"
        @focus="($event.target as HTMLInputElement).select()"
      />
      <button
        v-blur-on-click
        class="invite-btn"
        :class="{ 'invite-btn--done': copied }"
        :aria-label="canShare ? 'Partilhar ligação' : copied ? 'Copiado' : 'Copiar ligação'"
        :title="canShare ? 'Partilhar' : 'Copiar'"
        @click="shareLink"
      >
        <Transition name="icon-swap" mode="out-in">
          <Check v-if="copied" key="done" :size="18" :stroke-width="3" />
          <Share2 v-else-if="canShare" key="share" :size="18" />
          <Copy v-else key="copy" :size="18" />
        </Transition>
      </button>
    </div>

    <PlayerList
      :players="players"
      :me-id="me?.id ?? null"
      :can-kick="isHost"
      :show-wins="false"
      @kick="emit('kick', $event)"
    />

    <VersusSettings
      :settings="lobby.settings"
      :editable="isHost"
      :is-host="isHost"
      @configure="emit('configure', $event)"
    />

    <div class="setting">
      <label class="setting-label" for="versus-name">O teu nome</label>
      <input
        id="versus-name"
        v-model="nameDraft"
        class="name-input"
        :maxlength="LIMITS.nameLength"
        @keydown.enter="($event.target as HTMLInputElement).blur()"
        @blur="commitName"
      />
    </div>

    <VersusActions :lobby="lobby" :me="me" @ready="emit('ready', $event)" @leave="emit('leave')" />
  </div>
</template>

<style scoped>
.lobby {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
}

.room {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.room-label {
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  opacity: 0.65;
}

.room-code {
  font-size: 40px;
  font-weight: 800;
  letter-spacing: 0.18em;
  margin-right: -0.18em; /* letter-spacing trails the last glyph */
  line-height: 1.1;
}

.invite {
  display: flex;
  align-items: center;
  border: 1px solid var(--color-tile-border);
  border-radius: 6px;
  padding-left: 10px;
}

.invite-link {
  flex: 1;
  min-width: 0;
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  padding: 10px 0;
  border: none;
  background: transparent;
  color: var(--color-text);
  opacity: 0.8;
  outline: none;
}

.invite-btn {
  flex-shrink: 0;
  width: 44px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: none;
  color: var(--color-text);
  border-left: 1px solid var(--color-tile-border);
  transition: color 0.15s ease-out;
}

.invite-btn--done {
  color: var(--color-correct);
}

.setting {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.setting-label {
  font-size: 14px;
  text-transform: uppercase;
}

.name-input {
  font: inherit;
  padding: 6px 8px;
  border-radius: 4px;
  border: 1px solid var(--color-tile-border);
  background: transparent;
  color: var(--color-text);
  width: 60%;
}
</style>
