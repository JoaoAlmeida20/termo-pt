<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { ArrowLeft } from '@lucide/vue'

const emit = defineEmits<{ close: [] }>()

const root = ref<HTMLElement | null>(null)
let returnFocus: HTMLElement | null = null

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && !document.querySelector('.modal')) emit('close')
}

onMounted(() => {
  // Hand focus back only to keyboard users; after a mouse click, a focused header
  // button would swallow the next Enter meant for the game.
  const active = document.activeElement
  returnFocus = active instanceof HTMLElement && active.matches(':focus-visible') ? active : null
  root.value?.focus({ preventScroll: true })
  window.addEventListener('keydown', onKeydown)
})
onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true })
})

interface Source {
  name: string
  url: string
  by: string
  note?: string
}

const UMINHO_LEXICAL = 'https://www.psi.uminho.pt/pt/CIPsi/Laboratorios_Investigacao/Psicolinguistica/Paginas/Bases_Lexiais_Estudos_Normativos.aspx'

const SOURCES: Source[] = [
  { name: 'SUBTLEX-PT', url: UMINHO_LEXICAL, by: 'Universidade do Minho', note: 'familiaridade e formas verbais' },
  { name: 'P-PAL', url: 'http://p-pal.di.uminho.pt/tools', by: 'Universidade do Minho', note: 'familiaridade' },
  { name: 'ESCOLEX', url: UMINHO_LEXICAL, by: 'Universidade do Minho', note: 'comparação' },
  { name: 'Dicionário e listas de palavras pt_PT', url: 'https://natura.di.uminho.pt/wiki/doku.php?id=dicionarios:main', by: 'Projecto Natura, Universidade do Minho', note: 'palavras aceites, ortografia e formas' },
  { name: 'Dicionário VERO pt_BR', url: 'https://extensions.libreoffice.org/en/extensions/show/vero-verificador-ortografico-e-hifenizador-em-portugues-do-brasil', by: 'Raimundo Santos Moura e equipa VERO', note: 'palavras candidatas' },
  { name: 'FrequencyWords', url: 'https://github.com/hermitdave/FrequencyWords', by: 'hermitdave, a partir do OpenSubtitles 2018', note: 'familiaridade e brasileirismos' },
  { name: 'Corpora AC/DC', url: 'https://www.linguateca.pt/ACDC/', by: 'Linguateca', note: 'brasileirismos' },
  { name: 'CORLEX', url: 'https://clul.ulisboa.pt/recurso/lexico-multifuncional-computorizado-do-portugues-contemporaneo', by: 'Centro de Linguística da Universidade de Lisboa', note: 'avaliação' },
  { name: 'Leipzig Corpora Collection', url: 'https://wortschatz.uni-leipzig.de/en/download/por', by: 'Universidade de Leipzig', note: 'familiaridade, brasileirismos e nomes próprios' },
  { name: 'Wiktionary', url: 'https://kaikki.org/dictionary/Portuguese/', by: 'via kaikki.org', note: 'formas verbais, estrangeirismos e brasileirismos' },
  { name: 'LanguageTool', url: 'https://github.com/languagetool-org/languagetool', by: 'alternâncias pt-PT/pt-BR', note: 'avaliação' },
]

/** APA references: text before the italic part, the italic part (journal or proceedings), the rest, a link. */
interface Reference {
  key: string
  before: string
  em: string
  after: string
  url?: string
}

const REFERENCES: Reference[] = [
  { key: 'barreto2004', before: 'Barreto, F., & Amaro, R. (2004). Multifunctional computational lexicon of contemporary Portuguese: An available resource for multitype applications. In ', em: "Proceedings of the Fourth International Conference on Language Resources and Evaluation (LREC'04)", after: '. ELRA.', url: 'https://aclanthology.org/L04-1163/' },
  { key: 'goldhahn2012', before: 'Goldhahn, D., Eckart, T., & Quasthoff, U. (2012). Building large monolingual dictionaries at the Leipzig Corpora Collection: From 100 to 200 languages. In ', em: "Proceedings of the Eighth International Conference on Language Resources and Evaluation (LREC'12)", after: ' (pp. 759–765). ELRA.', url: 'https://aclanthology.org/L12-1154/' },
  { key: 'lison2018', before: 'Lison, P., Tiedemann, J., & Kouylekov, M. (2018). OpenSubtitles2018: Statistical rescoring of sentence alignments in large, noisy parallel corpora. In ', em: 'Proceedings of the Eleventh International Conference on Language Resources and Evaluation (LREC 2018)', after: '. ELRA.', url: 'https://aclanthology.org/L18-1275/' },
  { key: 'santos2000', before: 'Santos, D., & Bick, E. (2000). Providing Internet access to Portuguese corpora: The AC/DC project. In ', em: "Proceedings of the Second International Conference on Language Resources and Evaluation (LREC'00)", after: '. ELRA.', url: 'https://aclanthology.org/L00-1064/' },
  { key: 'soares2014a', before: 'Soares, A. P., Iriarte, Á., de Almeida, J. J., Simões, A., Costa, A., França, P., Machado, J., & Comesaña, M. (2014). Procura-PALavras (P-PAL): Uma nova medida de frequência lexical do português europeu contemporâneo. ', em: 'Psicologia: Reflexão e Crítica, 27', after: '(1), 110–123.', url: 'https://doi.org/10.1590/S0102-79722014000100013' },
  { key: 'soares2014b', before: 'Soares, A. P., Medeiros, J. C., Simões, A., Machado, J., Costa, A., Iriarte, Á., de Almeida, J. J., Pinheiro, A. P., & Comesaña, M. (2014). ESCOLEX: A grade-level lexical database from European Portuguese elementary to middle school textbooks. ', em: 'Behavior Research Methods, 46', after: '(1), 240–253.', url: 'https://doi.org/10.3758/s13428-013-0350-1' },
  { key: 'soares2015', before: 'Soares, A. P., Machado, J., Costa, A., Iriarte, Á., Simões, A., de Almeida, J. J., Comesaña, M., & Perea, M. (2015). On the advantages of word frequency and contextual diversity measures extracted from subtitles: The case of Portuguese. ', em: 'Quarterly Journal of Experimental Psychology, 68', after: '(4), 680–696.', url: 'https://doi.org/10.1080/17470218.2014.964271' },
  { key: 'ylonen2022', before: 'Ylonen, T. (2022). Wiktextract: Wiktionary as machine-readable structured data. In ', em: 'Proceedings of the Thirteenth Language Resources and Evaluation Conference', after: ' (pp. 1317–1325). ELRA.', url: 'https://aclanthology.org/2022.lrec-1.140/' },
]
</script>

<template>
  <Teleport to="body">
    <div ref="root" class="about" role="dialog" aria-modal="true" aria-labelledby="about-title" tabindex="-1">
      <header class="about-header">
        <button v-blur-on-click class="back-btn" aria-label="Voltar" @click="emit('close')">
          <ArrowLeft :size="24" />
        </button>
        <h1 id="about-title">Sobre</h1>
        <span class="spacer" />
      </header>

      <main class="about-body">
        <p>
          <strong>Termo PT</strong> é o
          <a href="https://www.nytimes.com/games/wordle/index.html" target="_blank" rel="noopener">Wordle</a>
          (de <a href="https://www.powerlanguage.co.uk/" target="_blank" rel="noopener">Josh Wardle</a>)
          em português de Portugal, inspirado no
          <a href="https://term.ooo" target="_blank" rel="noopener">Termo</a>
          de <a href="https://fserb.com" target="_blank" rel="noopener">Fernando Serboncini</a>.
        </p>
        <p>
          Há palavras novas todos os dias em três modos: Termo, Dueto e Quarteto. No Versus jogas online contra amigos.
        </p>

        <h2>Palavras</h2>
        <p>
          As palavras aceites vêm de dicionários de português europeu. As soluções são as mais familiares,
          medidas pela frequência em legendas e noutros corpora, e filtradas para tirar formas verbais
          conjugadas, nomes próprios e estrangeirismos.
        </p>

        <h2>Definições</h2>
        <p>
          Mantém premida uma linha jogada para ver a definição da palavra. As definições vêm do
          <a href="https://pt.wiktionary.org/" target="_blank" rel="noopener">Wikcionário</a>, resumidas, com licença
          <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.pt" target="_blank" rel="noopener">CC BY-SA 4.0</a>.
          Há também ligações para o
          <a href="https://dicionario.priberam.org/" target="_blank" rel="noopener">Priberam</a> e a
          <a href="https://www.infopedia.pt/dicionarios/lingua-portuguesa" target="_blank" rel="noopener">Infopédia</a>.
        </p>

        <h2>Fontes</h2>
        <ul class="sources">
          <li v-for="s in SOURCES" :key="s.name">
            <a :href="s.url" target="_blank" rel="noopener">{{ s.name }}</a>
            <span class="by"> · {{ s.by }}</span>
            <span v-if="s.note" class="note"> ({{ s.note }})</span>
          </li>
        </ul>

        <h2>Referências</h2>
        <ul class="references">
          <li v-for="r in REFERENCES" :key="r.key">
            {{ r.before }}<em>{{ r.em }}</em>{{ r.after }}
            <a v-if="r.url" :href="r.url" target="_blank" rel="noopener">{{ r.url.replace('https://', '') }}</a>
          </li>
        </ul>

        <p class="footer">
          <a href="https://github.com/JoaoAlmeida20/termo-pt" target="_blank" rel="noopener">Código no GitHub</a>
        </p>
      </main>
    </div>
  </Teleport>
</template>

<style scoped>
.about {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: var(--color-bg);
  color: var(--color-text);
  overflow-y: auto;
  outline: none;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.about-header {
  width: 100%;
  max-width: 720px;
  height: 50px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 8px;
  border-bottom: 1px solid var(--color-header-border);
}

.about-header h1 {
  font-size: clamp(20px, 6.4vw, 28px);
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.back-btn,
.spacer {
  width: 40px;
  height: 40px;
}

.back-btn {
  background: none;
  color: var(--color-text);
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
}

.about-body {
  width: 100%;
  max-width: 560px;
  padding: 20px 16px 40px;
}

h2 {
  font-size: 14px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  margin: 24px 0 8px;
}

p {
  font-size: 15px;
  line-height: 1.55;
  margin-bottom: 10px;
}

.references {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.45;
}

.references li {
  padding-left: 12px;
  text-indent: -12px;
}

.references a {
  word-break: break-all;
}

.sources {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 14px;
  line-height: 1.4;
  margin-top: 12px;
}

.by,
.note {
  font-weight: 500;
  opacity: 0.75;
}

.footer {
  margin-top: 28px;
  font-size: 14px;
}
</style>
