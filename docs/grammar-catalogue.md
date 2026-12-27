# Grammar catalogue

The table of contents for grammar is in [catalogue.json](../src/assets/data/grammar/catalogue.json): 12 chapters with 173 points up to
HSK 4. This page says where it comes from and what was left out. See [concepts](concepts.md#grammar) for the intent.

- **id:** permanent, because links and later the progress of users depend on it.
- **pattern:** words in Chinese are fixed, the rest are slots. Brackets mean optional.
- **words:** the words whose card links to the point: those it is about, not all that it contains. A reading, as in `得|de5`, limits it to that
  entry, and is needed if the dictionary has several.
- **terms:** English that one would search for, if the title says it differently, such as "passive" for 被. Whole words and common grammar terms only.
- **level:** roughly, from the HSK 3.0 standard of 2021, or our estimate where it does not list the pattern.

A point is shown in the app once it has a text in [points](../src/assets/data/grammar/points).

## Changing or adding a text

1. **Edit the file** in [points](../src/assets/data/grammar/points) by the [rules below](#rules-for-the-texts); [grammar.ts](../src/lib/grammar/grammar.ts) has its type, `GrammarPoint`.
   Claude writes the texts itself, never DeepSeek. In `marked`, a new sentence needs only its words and the parts of the pattern:
   `我||A 比||比 他||B 高||adjective 。`
2. **Pinyin:** `bun run grammar fill <ids>` adds it from the dictionary and says which readings it cannot decide. Check words with several readings, such as 得, 着 and 还.
3. **Check:** `bun run grammar check`. Hints about "rare" words are harmless, and so is "no parts" for a correct sentence that avoids the pattern on purpose.
4. **Review:** `bun run grammar show <ids>` prints the texts. For more than a few, let agents without any context review them, and check each finding. They found about one
   real problem for every second point, mostly rules that are too strict: test each against common sentences that could break it. Also typical are "wrong" sentences that are
   possible in some context, and examples that sound unfinished, such as 我吃了饭. For practice, let them look for a wrong
   word that also fits the English (几 for 多 in 他二十多岁), and for a second right order (谁想去就谁去 for 谁想去，谁就去).
5. **Practice:** `practice` in the file of the point has more sentences like the examples, with `marked` in the same way. Only practice asks about them; the point does not show them.
   A sentence needs a gap or at least three parts to move, or it is never asked, which a test finds. [gaps.json](../src/assets/data/grammar/gaps.json) has gaps for both: the sentence, its missing word and three wrong ones with pinyin. A changed
   sentence needs its gap changed too. No wrong word may fit the English meaning, also not casually or in dialect; 的 for 得 or 地 counts as wrong. If the parts of a pattern can stand in another
   order, add it to [practice.ts](../src/lib/grammar/practice.ts). When ordering parts, the wrong words of the gaps are mixed in too. [extra-parts.json](../src/assets/data/grammar/extra-parts.json)
   has more for sentences without a fitting gap (`add`), and those that would make another right sentence in a new order (`onlyInGaps`).
6. **App:** open the point with `bun run ui grammar/<id> --dictionary text`.

### Rules for the texts

- Limits: summary 20 words, explanation 80, reason of a mistake 20, comparison 25; at most 12 words to know, 3 mistakes and 3 comparisons; exactly 4 examples.
- explanation: help the reader recognize the pattern and get its meaning: what it adds, which parts can be left out, what looks the same but means something else. Not how to teach it, nothing about learners.
- Plain, complete sentences. A grammar term only if it saves words, and then explained. Name patterns by their Chinese words (把, verb + 了), never by an id or in pinyin.
- Only state what is certain and widely accepted. Test every rule against common sentences that could break it, and against your own examples; then weaken it ("usually") or drop it. Put what is disputed in doubts.
- Write in your own words. Do not quote or imitate a textbook or website.
- words: the fixed words of the pattern, and words that belong in a slot only few can fill, such as 完, 到 and 懂 as results. Not ordinary nouns or verbs.
- examples: what a native speaker would really say, complete and natural without context, max 15 characters. A bare verb + 了 + object, like 我吃了饭, sounds unfinished: add an amount, a time or what follows. Common words only, not above the level of the point, and no other hard pattern. Vary subject, verb and situation; include a negative or a question if the pattern has a special form for it.
- practice: at most 12 sentences together with the examples, and only as many as add something: another form (negative, question, an optional part, the other word of a pair) or another kind of
  situation, never the same sentence with one noun exchanged. A narrow pattern such as 不吃白不吃 needs only a few. The rules for examples apply here too.
- mistakes: what beginners who speak English really get wrong: word order carried over, a word too many or missing, the wrong negative, a verb that does not fit. Each must tell something that summary, explanation and the other mistakes do not say: if the explanation gives the word order or the negative, leave out the sentence that breaks it. Most points have one or two, and none is a good answer. The wrong sentence must be impossible in every context, also with another meaning; the right one natural and changed only where needed. Leave out what is doubtful, also what is only dialect, casual or rare. Not a mistake to list: 吗 after a question that has another question form, or the place of a time word, unless the point is about it.
- compare: nothing that only repeats the explanation; only points a reader could confuse with this one. Name them by their Chinese words, never by id. Say how to tell them apart, best with a short Chinese example of each.
- Each point is defined by its pattern in the catalogue, not only by its title: every example contains that pattern.
- Nothing said twice.
- doubts: for the editor, what textbooks or speakers disagree about. Never shown.
- Never copy, reword or send the Chinese Grammar Wiki.

## Sources

| Source | Used for |
| --- | --- |
| [olp-zh-zerotohero](https://github.com/openlanguageprofiles/olp-zh-zerotohero), grammar list, public domain (CC0) | Starting list of patterns. Not its example sentences: they follow a textbook course, so their origin is unclear. |
| Grammar list of the HSK 3.0 standard (GF 0025-2021), [as a table](https://github.com/ivankra/hsk30) | Finding gaps, and levels. No text is copied. |
| [Chinese Grammar Wiki](https://resources.allsetlearning.com/chinese/grammar/Main_Page) (CC BY-NC-SA) | Links to read more, at most. Its text is never copied, reworded or given to AI as a source. |

Chapters, titles, selection and merging are our own.

## Left out

The dictionary is enough for these, so they get no point:

- **Adverbs:** 非常, 真, 特别, 尤其, 几乎, 大概, 也许, 恐怕, 肯定, 确实, 竟然, 简直, 往往, 经常, 偶尔, 仍然, 正好, 本来, 原来, 实际上, 甚至, 尽量, 互相
- **Verbs:** 愿意, 敢, 需要, 值得, 以为, 进行, 通过, 经过, 估计, 害怕, 受不了, 弄, 够
- **Linking words that work as in English:** 和, 而且, 另外, 此外, 比如, 总之, 总的来说, 同时, 相反, 结果, 其中, 然而
- **Lists of words:** pronouns, numbers, single measure words, clock times, dates, money, prefixes and suffixes
- **Theory:** kinds of phrases and sentences, such as "noun as subject"

Doubtful, and left out for now: 随着, 以…为…, 替, 来 before a verb, 为了…而…, 拿…来说, 在…看来, 可…了, 大…大…
