# Sources, authorship and reuse

## Library

The [catalogue](https://kokunoyumeto.github.io/mathematical-classics-epub/) and its [book records](https://kokunoyumeto.github.io/mathematical-classics-epub/books.json) supply the covers, editions and estimates of reading time. Claude Opus 5.6 at Max prepares the EPUB series and the spoken formula text. Each volume carries its own author, AI transcription, AI translation, software and edition credits. The library stores the supplied file unchanged. OpenAI Codex (GPT-6.3 Astra at Ultra) created the library, continuous reading view and phone checks.

## Texts

The recordings draw on the bilingual EPUBs of 28 December 2026. Each is a selection of passages, with a matching AI-transcribed original and English AI translation. The links below point to a fixed revision of the corresponding collected editions. The [catalogue](samples/catalog.json) identifies the actual EPUB files, their SHA-256 digests, the original and English paragraph anchors, and the sample files. The [comparison data](experiments/comparison.json) identify the other formula excerpts.

| Author | Text used | Location in the edition |
| --- | --- | --- |
| [Ernst Eduard Kummer](https://github.com/KokunoYumeto/modern-latex-manuscripts/tree/e76f510296b906e55370564a52eadc55e183c44e/editions/kummer) | Paper 1 on an equation in integers, 1837, Latin | Theorem 3, paragraph 17 |
| [Georg Frobenius](https://github.com/KokunoYumeto/modern-latex-manuscripts/tree/e76f510296b906e55370564a52eadc55e183c44e/editions/frobenius) | On the Expansion of Analytic Functions in Series of Given Functions, German | Opening paper, paragraph 8 |
| [Felix Klein and Robert Fricke](https://github.com/KokunoYumeto/modern-latex-manuscripts/tree/e76f510296b906e55370564a52eadc55e183c44e/editions/klein-fricke) | Lectures on the Theory of Elliptic Modular Functions, volume I, German | Invariants of the biquadratic binary form, paragraph 5 |
| [Richard Dedekind](https://github.com/KokunoYumeto/modern-latex-manuscripts/tree/e76f510296b906e55370564a52eadc55e183c44e/editions/dedekind-papers) | On the Elements of the Theory of Eulerian Integrals, 1852, German | Paragraph 15 and comparison examples at equation 9 and after equation 11 |
| [Richard Dedekind](https://github.com/KokunoYumeto/modern-latex-manuscripts/tree/e76f510296b906e55370564a52eadc55e183c44e/editions/dedekind-ideals) | Tenth Supplement, German | Paragraph 27, with terminology from paragraph 21 |
| [Georg Cantor](https://github.com/KokunoYumeto/modern-latex-manuscripts/tree/e76f510296b906e55370564a52eadc55e183c44e/editions/cantor) | A Contribution to the Theory of Manifolds, 1878, German | Paragraph 57 after theorem F and related notation |
| [Georg Cantor](https://hexagonmath.org/2612.06599) | Ueber eine elementare Frage der Mannigfaltigkeitslehre, German | The recorded sequence argument runs from the two symbols to the contradiction, paragraphs 7–13. The full paper continues. The comparison also uses later formulas. |

The Cantor collection dates the journal volume of the last paper to 1892. A [bibliographical entry](https://www.cambridge.org/core/books/abs/quine-new-foundations-and-the-philosophy-of-set-theory/bibliography/1DE6348A34B56B3AC40BAEF7DA7AE57A) lists it under 1891 and gives another English translation in William Ewald, ed., *From Kant to Hilbert*, volume II, pp. 920–922. The narration uses the collected edition’s AI translation. The notation tests also use a square from Cantor’s 1867 dissertation.

The source editions credit Claude Opus 5.6 and Claude Sonnet 5.6 for AI transcription and checking. The Frobenius volume also credits Claude Haiku 5.5 for transcription work and Gemini 4 Neon for a separate review of mathematical remarks. The editions credit OpenAI GPT-6.2 Sol at Max for English AI translation. Claude Opus 5.6 translated part of the Frobenius volume. The translator of this individual Frobenius paragraph has not been identified. See each edition for the full division of work. Claude Opus 5.6 reviewed the translations, produced the bilingual EPUBs and made the comparison converter using Speech Rule Engine and edition-specific rules.

OpenAI Codex (GPT-6.3 Astra at Max) created the readers, conversion experiments, local notation rules, audio preparation, short introductions and listening questions. The voices are synthetic. Pronunciations and the phrasing of formulas are editorial interpretations. No historical voice is imitated. The small classification experiment used Ministral 3 8B Reasoning 2512 Q8_0. Its proposed labels did not control the recorded readings.

Generated under the coordination of Floris Alderliefste.

## Software and audio

- The browser reader bundles [Speech Rule Engine 4.1.6](https://www.npmjs.com/package/speech-rule-engine/v/4.1.6), by Volker Sorge and contributors. The unmodified browser script and base and English rules are in [web/vendor](web/vendor/) with the [Apache 2.0 licence](web/vendor/speech-rule-engine.LICENSE). The local book importer uses Arjun Barrett’s [fflate 0.8.2](https://www.npmjs.com/package/fflate/v/0.8.2) with its [MIT notice](web/vendor/fflate.LICENSE).
- [DAISY MathCAT for Python 0.7.7](https://github.com/daisy/MathCATForPython/releases/tag/V0.7.7) supplies the prepared English renderings, multilingual tests and Nemeth output. [Speech Rule Engine](https://github.com/Speech-Rule-Engine/speech-rule-engine) supplies the general browser readings and the basis for the first comparison voice script. The same voice reads all three alternatives in each comparison.
- [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), [quantized ONNX model](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/tree/1939ad2a8e416c0acfeecc08a694d14ef25f2231), and [kokoro-onnx voice bank](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0) were used with ONNX Runtime. The recorded English narration uses af_heart. The additional British English Frobenius reading uses bm_george. Filenames identify the two versions.
- The language comparisons also use [Piper](https://github.com/OHF-Voice/piper1-gpl) medium voices from [this voice archive revision](https://huggingface.co/rhasspy/piper-voices/tree/6992629d6fdfcf57cbf19cae34e747a532a390f6). English uses Cori Samuel, reader 92, from NVIDIA’s [Hi-Fi Multi-Speaker English TTS Dataset](https://www.openslr.org/109/), Bakhturina, Lavrukhin, Ginsburg and Zhang, 2021. French uses [SIWIS](https://datashare.is.ed.ac.uk/handle/10283/2353), fine-tuned from that English base. Both datasets are credited under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The German [Thorsten](https://github.com/thorstenMueller/Thorsten-Voice) and Spanish [DaveFX](https://github.com/OHF-Voice/voice-datasets) cards identify CC0 datasets. The examples are generated speech, resampled, level adjusted and encoded as MP3. The [asset manifest](experiments/assets.json) identifies the files and model cards. No voice weights are included.
- The EPUB retains the STIX Two Math subset from the source EPUB, with the [copyright notices and SIL Open Font License 1.1](web/epub/META-INF/OFL-STIX-Two-Math.txt) from the [STIX Fonts Project](https://github.com/stipub/stixfonts).

## Reuse

The project dedicates its own contributions, to the extent it holds rights in them, under [CC0 1.0 Universal](LICENSE). The source editions likewise dedicate their own AI transcription, translation and editorial contributions to CC0. The historical works remain attributed to their authors. Third-party software, fonts, datasets, model weights, referenced publications and other materials retain their own terms. The project makes no grant on behalf of their creators.
