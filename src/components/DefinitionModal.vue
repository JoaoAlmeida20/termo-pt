<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ExternalLink } from '@lucide/vue'
import type { LetterState } from '../engine/types'
import { fetchDefinition, wiktionaryPage, type Definition } from '../definitions/wiktionary'
import { dictionaryLinks } from '../definitions/links'
import { openDefinition } from '../composables/useDefinition'
import ModalOverlay from './ModalOverlay.vue'

const props = defineProps<{
  word: string
  states?: readonly LetterState[]
}>()

defineEmits<{ close: [] }>()

const status = ref<'loading' | 'ready' | 'missing' | 'error'>('loading')
const definition = ref<Definition | null>(null)

watch(
  () => props.word,
  async (word) => {
    status.value = 'loading'
    definition.value = null
    try {
      const d = await fetchDefinition(word)
      if (word !== props.word) return
      definition.value = d
      status.value = d ? 'ready' : 'missing'
    } catch {
      if (word === props.word) status.value = 'error'
    }
  },
  { immediate: true },
)

const tiles = computed(() =>
  [...props.word].map((letter, i) => ({ letter, state: props.states?.[i] ?? 'plain' })),
)
/** Set when the definition is another word's: a redirect, or the singular of a plural. */
const shownWord = computed(() => {
  const title = definition.value?.title
  return title && title.toLowerCase() !== props.word ? title : null
})
const links = computed(() => dictionaryLinks(props.word))
const pageUrl = computed(() => wiktionaryPage(definition.value?.title ?? props.word))
</script>

<template>
  <ModalOverlay sheet :priority="1" @close="$emit('close')">
    <h2 class="def-word" :style="{ '--n': tiles.length }">
      <span class="sr-only">{{ word }}</span>
      <span v-for="(t, i) in tiles" :key="i" class="def-tile" :class="`def-tile--${t.state}`" aria-hidden="true">{{ t.letter }}</span>
    </h2>

    <div class="def-body" aria-live="polite">
      <p v-if="status === 'loading'" class="def-status">A carregar…</p>
      <p v-else-if="status === 'error'" class="def-status">Não foi possível carregar a definição.</p>
      <p v-else-if="status === 'missing'" class="def-status">Sem definição no Wikcionário.</p>
      <template v-else-if="definition">
        <p v-if="shownWord" class="def-pos">Definição de <strong>{{ shownWord }}</strong></p>
        <section v-for="(entry, i) in definition.entries" :key="i" class="def-entry">
          <p class="def-pos">{{ entry.pos }}<template v-if="entry.gram"> · {{ entry.gram }}</template></p>
          <ol class="def-senses">
            <li v-for="(sense, j) in entry.senses" :key="j">{{ sense }}</li>
          </ol>
        </section>
        <p v-if="definition.lemmas.length" class="def-lemmas">
          Ver
          <template v-for="(lemma, i) in definition.lemmas" :key="lemma">
            <template v-if="i">,</template>
            <button v-blur-on-click class="def-lemma" @click="openDefinition(lemma)">{{ lemma }}</button>
          </template>
        </p>
        <p class="def-credit">
          Fonte: <a :href="pageUrl" target="_blank" rel="noopener">Wikcionário</a>
        </p>
      </template>
    </div>

    <div class="def-links">
      <a v-for="l in links" :key="l.name" class="def-link" :href="l.url" target="_blank" rel="noopener">
        {{ l.name }}
        <ExternalLink :size="13" :stroke-width="2.5" aria-hidden="true" />
      </a>
    </div>
  </ModalOverlay>
</template>

<style scoped>
.def-word {
  display: flex;
  gap: 4px;
  /* Clear of the close button; long words shrink their tiles to fit. */
  padding-right: 36px;
  --def-tile: min(34px, calc((100% - 4px * (var(--n) - 1)) / var(--n)));
}

.def-tile {
  width: var(--def-tile);
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  color: var(--color-tile-text);
  font-size: 19px;
  font-weight: 600;
  text-transform: uppercase;
}

.def-tile--correct {
  background: var(--color-correct);
}

.def-tile--present {
  background: var(--color-present);
}

.def-tile--absent {
  background: var(--color-absent);
}

.def-tile--plain {
  background: var(--color-key-bg);
  color: var(--color-key-text);
}

.def-body {
  margin-top: 14px;
}

.def-status {
  font-size: 15px;
  opacity: 0.75;
}

.def-pos + .def-entry,
.def-entry + .def-entry {
  margin-top: 12px;
}

.def-pos {
  font-size: 14px;
  font-style: italic;
  opacity: 0.75;
}

.def-senses {
  margin-top: 6px;
  padding-left: 22px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 15px;
  font-weight: 500;
  line-height: 1.4;
}

.def-lemmas {
  margin-top: 12px;
  font-size: 15px;
}

.def-lemma {
  background: none;
  padding: 0;
  color: var(--color-link);
  font-size: inherit;
  font-weight: 700;
  text-decoration: underline;
}

.def-credit {
  margin-top: 14px;
  font-size: 12px;
  opacity: 0.75;
}

.def-credit a {
  color: inherit;
}

.def-links {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  margin-top: 16px;
}

.def-link {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 44px;
  padding: 0 4px;
  border-radius: 4px;
  background: var(--color-key-bg);
  color: var(--color-key-text);
  font-size: 14px;
  font-weight: 700;
  white-space: nowrap;
  text-decoration: none;
}

/* Narrow phones: the names alone fit three across. */
@media (max-width: 380px) {
  .def-link svg {
    display: none;
  }
}

.def-link:hover {
  opacity: 0.85;
}
</style>
