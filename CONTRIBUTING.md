# Adding a reading

Start with the author's definitions. The aim is to say the mathematics naturally in the language of narration, as the author might explain it aloud. A reading can be well supported without being an attested phrase. Give the supporting passage and label an inference as such.

## Two examples

In [Cantor’s AI-transcribed German](samples/cantor.de.xhtml), a variable is assigned a particular interval of values. The preceding paragraph explicitly introduces *Hülfsveränderliche* (auxiliary variables). In the [English passage](samples/cantor.xhtml) the raised, parenthesized nu identifies a member of that family. Saying “with index nu” preserves the role. The detailed reading preserves the parentheses. Compare [the decisions](samples/cantor.roles.json) with paragraphs 56–57 after theorem F in the [1878 paper](https://github.com/KokunoYumeto/modern-latex-manuscripts/tree/e76f510296b906e55370564a52eadc55e183c44e/editions/cantor).

In [Dedekind’s AI-transcribed German](samples/dedekind-ideals.de.xhtml), r is an arbitrary positive rational number. In the preceding argument he considers roots of equations. This is a genuine [power](samples/dedekind-ideals.roles.json). His convention in paragraph 21 explains why “integer” in this passage means algebraic integer. A short spoken introduction identifies the convention. The displayed [English translation](samples/dedekind-ideals.xhtml) retains the source wording.

## Working method

1. Identify the edition, author, language and precise unit. Look for an explicit definition, a worked example, and any change of meaning in the surrounding text. Distinguish the printed convention from a later textbook convention.
2. Run the [converter](GUIDE.md) without a decisions file. Keep the unaltered presentation MathML, original-language source, translation credits and source digest. Inspect each flagged occurrence. A matching shape alone cannot bind an interpretation.
3. Put decisions in a separate JSON object, indexed by the occurrence keys in the output script. Each decision needs an evidence string. The key binds the XHTML member, its contents, block identifier, ordinal and formula. For relevant definitions elsewhere in the book, check the edition and the referenced text again. Standalone extracts and full EPUB members have different keys.
4. Use one role per raised mark in document order. The supported names are `index`, `label`, `power`, `derivative`, `prime` and `unknown`. Keep visible primes audible. An optional `roman` flag is for verified Roman labels. `redundant_group` can remove a redundant standalone pair around one atom. The special `endpoints` reading requires a checked interval with inclusion or exclusion clear from the prose.
5. Where a choice is unclear, leave the raised mark neutral. Check a true power and a similar-looking non-power as separate tests. Verify both renderings, including fraction boundaries, upper and lower indices, negatives, distinct letter case and the next word after each formula.
6. Listen to the result. A pronunciation hint belongs in the voice layer. Keep it out of the typeset mathematics. Document the source of any contributed passage, the exact version, the scope of any AI work, and the basis for reuse.

The files in [samples](samples/) are small working inputs. [The catalogue](samples/catalog.json) gives their source coordinates. [The six prepared scripts](tool/selections.json) can be used without the original EPUBs. The portable script format is experimental and project-specific. Use an ordinary EPUB or XHTML document with MathML as the durable source.
