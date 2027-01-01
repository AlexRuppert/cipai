# Dictionary data

Where the words and characters of the dictionary come from, how to change them, and how existing databases get the change.
What users see of it is in the [business logic](business-logic/dictionary.md).

## From the source to the database

1. **Sources,** all npm packages. The entries are CC-CEDICT from `cedict-json`. `chinese-lexicon` only gives the word counts of films and
   books, because its own entries are from 2019. `hanzi_chaizi` has the parts of characters.
   [source.ts](../src/seeding/source.ts) reads the first two and leaves only simplified characters and tone marks in the texts.
2. **Seed files.** `bun run seed:generate` writes them to `dist/seeds`. They are part of the build and not in version control. Words and
   characters are put together in [build-words.ts](../src/seeding/build-words.ts), parts in
   [character-parts.ts](../src/seeding/character-parts.ts).
3. **Database.** `bun run cli seed dictionary` loads the seed files, or only a part with `seed phrases` or `seed characters`. That adds what is
   missing. With `--update`, it also [updates](#existing-databases) what is there.

## What the generator decides

- **One entry for each word and reading.** The source has one for each traditional form. Ordinary ones come first, then names, then those that
  are only a variant.
- **The usual reading.** The counts are for words, not readings. The reading named first in `levels.json`, or else in
  `character-readings.json`, gets the largest share. So it comes first in search, in the reader and on the card of a character.
- **HSK level.** Only official words have one, in the column `hsk`; all others have 999999 there. The estimate, such as "≈ 5", is calculated from the
  column `rank` in [hsk.ts](../src/lib/dictionary/hsk.ts) and stored nowhere.
- **Meanings.** Old ones, and those that only say how the word is written, are left out unless there is nothing else. Notes such as "Taiwan pr." come last. An entry that
  only names another word, such as 一点儿, gets the meanings of that one as well ([references.ts](../src/seeding/references.ts)).
- **Parts of speech.** Those of the syllabus of 2021, the ones added by hand, or "idiom" if a meaning says so. The column `parts_of_speech` has a list such as `["verb","noun"]`.
- **Measure word.** Missing means that it is not known. `null` means that the word needs none, such as 年.

## Files made by hand

A word is named with its reading, such as `"长 chang2"`. The generator stops if a word or meaning named there is not in the source, so a newer edition cannot silently
undo a choice.

| File | Contents |
| --- | --- |
| [main-meanings.json](../src/seeding/main-meanings.json) | The one to three meanings to show first, each by its start. It never rewrites or removes one. All official HSK words were checked; those that are missing were fine. |
| [added-meanings.json](../src/seeding/added-meanings.json) | Usual meanings of official words that the source lacks, such as 夫人 "wife". They come first, unless main-meanings.json names an order. The generator stops once the source has the same text itself; then remove it here. |
| [measure-words.json](../src/seeding/measure-words.json) | Measure words that the source lacks or has wrong. All nouns of HSK 1 to 4 were decided. |
| [measure-words.ts](../src/lib/measure-words/measure-words.ts) | Not for the dictionary, but for the [training of measure words](business-logic/grammar.md#practicing-measure-words): nouns with all measure words that are right, as the dictionary stores only one. `bun run dictionary:check measures` compares both. |
| [examples.json](../src/seeding/examples.json) | One sentence for each word of HSK 1 to 4, with its pinyin and translation. Written by Claude, checked by a test and by the reader. |
| [parts-of-speech.json](../src/seeding/parts-of-speech.json) | The parts of speech of official words for which the syllabus names none. |
| [character-parts.json](../src/seeding/character-parts.json) | Parts of characters that the source takes apart wrongly, short names for parts, and forms of the same part, such as 艸 and 艹. |
| [character-readings.json](../src/assets/data/character-readings.json) | The usual readings of single characters, the first one first. |
| [extra-entries.ts](../src/seeding/extra-entries.ts) | Official words that the source lacks. The server adds the missing ones at each start. |
| [levels.json](../src/assets/data/hsk/levels.json), [words.json](../src/assets/data/hsk/words.json), [parts-of-speech.json](../src/assets/data/hsk/parts-of-speech.json) | The official words of each level, the ready-made lists, and what the syllabus says about the words. Written by [hsk-lists.ts](../scripts/hsk-lists.ts), which has the exceptions by hand and stops if a word has no entry. |
| [character-roles.json](../src/assets/data/character-roles.json) | Which part of a character hints at its meaning and which at its sound. Written by [character-roles.ts](../scripts/character-roles.ts) and only loaded by the server. They often differ from the stored parts, which show how a character is put together. |

## Changing something

1. Change the file or the generator, never `dist/seeds`.
2. Run `bun run seed:generate`, then `bun run dictionary:check`. It checks the texts, readings, levels and parts, reads all examples and sentences of the grammar with the
   reader, prints what is suggested to made-up learners, and searches, in about 40 seconds. It measures the search in three ways, with these results in December 2026:

   | Searched | Right word first |
   | --- | --- |
   | The [examples](../scripts/search-examples.ts), which must all work | 127 of 128, without "cities" |
   | [Everyday words](../scripts/everyday-words.txt), written without looking at the entries | 1,037 of 1,225, and 1,201 among the first three |
   | The first translation of each word of HSK 1 to 4 | 1,472 of 1,595 |

   `bun run dictionary:check misses` lists the others, to compare before and after a change; many are fine, such as 丑 for "ugly". An everyday word that the entries call
   differently belongs in [other-words.json](../src/server/api/dictionary/phrases/other-words.json).
3. Add `seed dictionary --update` to the [production to-do](production-todo.md). The user runs it, also for the local database.

For a newer edition of the source, also run `bun run scripts/hsk-lists.ts` before and `bun run grammar check` after step 2.
CC-CEDICT requires credit, which is at the end of the settings and in the [README](../README.md#sources).

## Existing databases

`seed dictionary --update` brings a database to the seed files
([update-dictionary.ts](../src/server/admin/update-dictionary.ts)). Running it again changes nothing. For words, it does this in order:

1. **Changed readings.** The entry keeps its id and so its cards, such as 宝宝 with bao3bao5 instead of bao3bao3. The new reading must be the only one with the same
   syllables, or else the only one of the word. If it has an entry already, cards, marks and words in lists move there. Loading an older backup uses
   [the same rule](../src/lib/dictionary/new-reading.ts).
2. **Contents,** by who wrote them:

   | Entry | Meanings | Measure word | Example | Rank | HSK level, parts of speech |
   | --- | --- | --- | --- | --- | --- |
   | From the dictionary | new | new | new | new | new |
   | From the dictionary, completed by AI | new | new if the dictionary knows it | new if there is none | new | new |
   | Corrected | stay | stay | stays | new | new |
   | Written by AI or a user | stay | stay | stays | stay | new |
   | Deleted while a card or longer phrase needed it | new | new | new | new | new |

   Explanations, memory aids and word families stay, except for deleted entries, which start again as the dictionary has them.
3. **Picks of "Explain"** follow their translation into the new text, or lapse.
4. **Dropped words** are deleted if nothing uses them and neither AI nor a person wrote anything for them. The command names those that stay.
5. **Texts in the reader** are split again at the next visit.

Readings of characters that are gone are deleted too, unless AI wrote a memory aid or word family for them.

An entry without a rank that AI completed looks like one that AI wrote, so it counts as the latter. The command takes about 30 seconds on a computer. It needs up to 320 MB of
memory, and the running app 90; the server has 512. To see what it would do, run it on a copy: set `DB` to the path of the copy.
