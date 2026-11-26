# termo-pt

**Termo PT** is a European Portuguese version of [Wordle](https://www.nytimes.com/games/wordle/index.html), the popular word guessing game originally created by [Josh Wardle](https://www.powerlanguage.co.uk/).

Inspired by [Termo](https://term.ooo), a version of Wordle for Brazilian Portuguese created by [Fernando Serboncini](https://fserb.com).

## Word List

The word lists (`corpus/`, built by `corpus/experiments/2026-10-16-autostudy/`) combine European Portuguese dictionaries and frequency corpora. Word familiarity is anchored on the [SUBTLEX-PT](https://www.psi.uminho.pt/pt/CIPsi/Laboratorios_Investigacao/Psicolinguistica/Paginas/Bases_Lexiais_Estudos_Normativos.aspx) lexicon for European Portuguese, derived from film and television subtitles, built by researchers at the Universidade do Minho:

> Soares, A. P., Machado, J., Costa, A., Iriarte, A., Simões, A., de Almeida, J. J., Comesaña, M., & Perea, M. (2015). On the advantages of frequency measures extracted from subtitles: The case of Portuguese. *Quarterly Journal of Experimental Psychology*, *68*, 680–696.

Other sources used to build the lists:

- [Natura / LibreOffice pt_PT Hunspell dictionary](https://natura.di.uminho.pt/) (Projecto Natura, Universidade do Minho; GPL/LGPL/MPL) and VERO pt_BR Hunspell dictionary (LGPLv3/MPL)
- OpenSubtitles 2018 word frequencies via [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) (CC BY-SA 4.0)
- [Linguateca](https://www.linguateca.pt/) AC/DC corpora
- [CORLEX](https://clul.ulisboa.pt/) (Centro de Linguística da Universidade de Lisboa)
- [Leipzig Corpora Collection](https://wortschatz.uni-leipzig.de/) Portuguese news and web corpora
- [Wiktionary](https://en.wiktionary.org/) via [kaikki.org](https://kaikki.org/) (CC BY-SA)
- ESCOLEX (Soares et al.), for comparison
- [LanguageTool](https://github.com/languagetool-org/languagetool) pt dialect alternations, for evaluation (LGPL)
