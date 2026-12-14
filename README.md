# termo-pt

**Termo PT** is a European Portuguese version of [Wordle](https://www.nytimes.com/games/wordle/index.html), the popular word guessing game originally created by [Josh Wardle](https://www.powerlanguage.co.uk/).

Inspired by [Termo](https://term.ooo), a version of Wordle for Brazilian Portuguese created by [Fernando Serboncini](https://fserb.com).

## Definitions

Press and hold a played row to see the word's definition. Definitions are fetched from the Portuguese Wiktionary, [Wikcionário](https://pt.wiktionary.org/), through the [MediaWiki API](https://pt.wiktionary.org/w/api.php), and are shown shortened, under the [Creative Commons Attribution-ShareAlike 4.0 License](https://creativecommons.org/licenses/by-sa/4.0/) (CC BY-SA 4.0). Each definition links to its Wiktionary page, and to [Priberam](https://dicionario.priberam.org/) and [Infopédia](https://www.infopedia.pt/dicionarios/lingua-portuguesa).

## Word List

The word lists (`corpus/`, built by `corpus/experiments/2026-10-16-autostudy/`) combine European Portuguese dictionaries and frequency corpora. Accepted guesses come from the dictionaries; answers are the most familiar words, ranked by frequency in subtitles and other corpora, with conjugated verb forms, proper nouns and foreign loans filtered out.

Sources:

- [SUBTLEX-PT](https://www.psi.uminho.pt/pt/CIPsi/Laboratorios_Investigacao/Psicolinguistica/Paginas/Bases_Lexiais_Estudos_Normativos.aspx) (Universidade do Minho), for familiarity and spotting conjugated verb forms (Soares et al., 2015)
- [P-PAL](http://p-pal.di.uminho.pt/tools) frequencies, as shipped in SUBTLEX-PT (Universidade do Minho), for familiarity (Soares, Iriarte, et al., 2014)
- [ESCOLEX](https://www.psi.uminho.pt/pt/CIPsi/Laboratorios_Investigacao/Psicolinguistica/Paginas/Bases_Lexiais_Estudos_Normativos.aspx) (Universidade do Minho), for comparison (Soares, Medeiros, et al., 2014)
- [pt_PT Hunspell dictionary and word lists](https://natura.di.uminho.pt/wiki/doku.php?id=dicionarios:main) (Projecto Natura, Universidade do Minho, as shipped in [LibreOffice](https://github.com/LibreOffice/dictionaries/tree/master/pt_PT)), for accepted guesses, spelling and word forms
- [VERO pt_BR Hunspell dictionary](https://extensions.libreoffice.org/en/extensions/show/vero-verificador-ortografico-e-hifenizador-em-portugues-do-brasil) (Raimundo Santos Moura and the VERO team, as shipped in [LibreOffice](https://github.com/LibreOffice/dictionaries/tree/master/pt_BR)), for candidate words
- [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) word frequencies built from [OpenSubtitles](https://www.opensubtitles.org/) 2018, for familiarity and detecting Brazilian usage (Lison et al., 2018)
- [AC/DC corpora](https://www.linguateca.pt/ACDC/) (Linguateca), for detecting Brazilian usage (Santos & Bick, 2000)
- [CORLEX / Léxico Multifuncional Computorizado do Português Contemporâneo](https://clul.ulisboa.pt/recurso/lexico-multifuncional-computorizado-do-portugues-contemporaneo) (Centro de Linguística da Universidade de Lisboa), for evaluation (Barreto & Amaro, 2004)
- [Leipzig Corpora Collection](https://wortschatz.uni-leipzig.de/en/download/por) Portuguese news and web corpora (Universität Leipzig), for familiarity, detecting Brazilian usage and spotting proper nouns (Goldhahn et al., 2012)
- [Wiktionary](https://en.wiktionary.org/) via [kaikki.org](https://kaikki.org/dictionary/Portuguese/), for spotting verb forms, foreign loans and Brazilian usage (Ylonen, 2022)
- [LanguageTool](https://github.com/languagetool-org/languagetool) pt-PT/pt-BR dialect alternations, for evaluation

References:

- Barreto, F., & Amaro, R. (2004). Multifunctional computational lexicon of contemporary Portuguese: An available resource for multitype applications. In *Proceedings of the Fourth International Conference on Language Resources and Evaluation (LREC'04)*. ELRA. https://aclanthology.org/L04-1163/
- Goldhahn, D., Eckart, T., & Quasthoff, U. (2012). Building large monolingual dictionaries at the Leipzig Corpora Collection: From 100 to 200 languages. In *Proceedings of the Eighth International Conference on Language Resources and Evaluation (LREC'12)* (pp. 759–765). ELRA. https://aclanthology.org/L12-1154/
- Lison, P., Tiedemann, J., & Kouylekov, M. (2018). OpenSubtitles2018: Statistical rescoring of sentence alignments in large, noisy parallel corpora. In *Proceedings of the Eleventh International Conference on Language Resources and Evaluation (LREC 2018)*. ELRA. https://aclanthology.org/L18-1275/
- Santos, D., & Bick, E. (2000). Providing Internet access to Portuguese corpora: The AC/DC project. In *Proceedings of the Second International Conference on Language Resources and Evaluation (LREC'00)*. ELRA. https://aclanthology.org/L00-1064/
- Soares, A. P., Iriarte, Á., de Almeida, J. J., Simões, A., Costa, A., França, P., Machado, J., & Comesaña, M. (2014). Procura-PALavras (P-PAL): Uma nova medida de frequência lexical do português europeu contemporâneo. *Psicologia: Reflexão e Crítica*, *27*(1), 110–123. https://doi.org/10.1590/S0102-79722014000100013
- Soares, A. P., Machado, J., Costa, A., Iriarte, Á., Simões, A., de Almeida, J. J., Comesaña, M., & Perea, M. (2015). On the advantages of word frequency and contextual diversity measures extracted from subtitles: The case of Portuguese. *Quarterly Journal of Experimental Psychology*, *68*(4), 680–696. https://doi.org/10.1080/17470218.2014.964271
- Soares, A. P., Medeiros, J. C., Simões, A., Machado, J., Costa, A., Iriarte, Á., de Almeida, J. J., Pinheiro, A. P., & Comesaña, M. (2014). ESCOLEX: A grade-level lexical database from European Portuguese elementary to middle school textbooks. *Behavior Research Methods*, *46*(1), 240–253. https://doi.org/10.3758/s13428-013-0350-1
- Ylonen, T. (2022). Wiktextract: Wiktionary as machine-readable structured data. In *Proceedings of the Thirteenth Language Resources and Evaluation Conference* (pp. 1317–1325). ELRA. https://aclanthology.org/2022.lrec-1.140/
