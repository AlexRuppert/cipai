# Roadmap: gaps between intent and implementation

This lists where the code does not yet match the [concepts](concepts.md). When a
gap is closed, remove it here and update [business logic](business-logic.md) in the
same change.

## Milestone 1: working flashcards and reviews

Complete since 2026-12-25: adding words, sessions, ratings and rescheduling, undo, and
resetting or removing a word. See [testing spaced repetition](development.md#testing-spaced-repetition).

## Open

The order implies no priority.

### Reader

**After reading,** later: a short round from the sentences that AI [prepared](concepts/ai.md#help-for-a-text), made by the app without another request. Such as filling gaps with words of the
text, or hearing a sentence and putting its parts in order. No schedule changes. The details are still to discuss.

**Listen before reading:** the player always shows the text. A choice in its menu could hide it and show a sentence only on a tap. The evidence is indirect:
learners of English often [know fewer words by ear than in writing](https://api.drum.lib.umd.edu/server/api/core/bitstreams/742803a6-d5a2-4cd0-adf3-127e98402546/content).

### Listening

So far, only single words, tones and one format of AI exercises train the ear. The details of both are still to discuss.

- **Sound training:** consonants and finals have no training, such as zh/j, ch/q, sh/x or -n/-ng. In [a study of 25 beginners](https://www.mdpi.com/2226-471X/5/2/20),
  only 29% heard zh correctly, 31% q and 46% x. It could work like the [tone training](business-logic/tones.md): hear a word, then choose between two that differ in one sound.
  Check first whether the voice of the iPhone is good enough. If not, there are [1,707 syllables recorded by one person](https://github.com/hugolpz/audio-cmn), but the
  license (CC BY-SA 4.0) requires credit.
- **Numbers by ear:** hear a price, a date, a phone number or something like 三万五千, then type it. The app can make these without AI. The evidence is one experienced
  teacher, who needs [twice as long for a phone number](https://www.hackingchinese.com/do-you-really-know-how-to-count-in-chinese/) in Chinese as in English.

### Review

**Without a connection:** answers already wait until the connection is back, but a session cannot start without one. Loading the next one in advance would help on trains and planes.

### AI

The rules are in [concepts](concepts/ai.md#ai). What they describe is built.

### Grammar

The intent is in [concepts](concepts.md#grammar). Built: the list with search and filters, the card, missing words, learning states with a suggestion, practice rounds, links from word cards and sentence explanations, AI texts that use chosen points, and practice with AI sentences from the user's words, with texts for all 173 points of the
[catalogue](grammar-catalogue.md).

**Later:** building sentences.

### Idea backlog

The user likes these, but they are not in focus. Do not start them without being asked.

- **My sentence,** once the learner has made more progress: the user writes a sentence with a given word. AI first marks only where something is wrong, and the user
  tries again. Then it shows the smallest correction, one reason and the grammar point.
- **Retell a text:** after reading, the user retells it in two or three sentences, with its key words as support. AI says what was missing and corrects at most three things.
- **A goal text:** the user picks a text they want to read, and the app offers the words that raise its known share the most, in small portions. AI can write an easier version as a step in between.
- **Measure words in practice:** "Which one goes with 衣服?" [Learners fall back on 个](https://d.lib.msu.edu/etd/19602). About 870 of the 5,000 most frequent words have one in
  the dictionary.
- **Recording oneself** while repeating a sentence, as the [tone training](business-logic/tones.md#speaking-tones) does for words. A
  [review of studies](https://ora.ox.ac.uk/objects/uuid:3104cae1-3a6b-400a-b173-de44384238d2) found that repeating after a speaker helps to be understood, but is unclear on single sounds.

### To try out

- **A listening round for walking,** only by ear. It is unclear whether iOS goes on playing while the screen is locked, so test that before anything else.

### Not intended for now

The user decided against these for the time being. Do not suggest them; wait until the user brings them up.

- **Social features** of any kind, such as messages to friends or a shared bamboo grove.
- **More motivation:** a story in chapters, comparing the known share of a text then and now, or a weekly letter about what was learned.
- **Selecting in search:** adding several results to the library at once, with the selection that the library has.
- **Database snapshots for 30 days** on the existing volume in production, instead of five. The setting in `fly.toml` is only for new volumes.
- **Ready-made lists for HSK 5 to 9:** as for [HSK 1 to 4](business-logic/library.md#lists). The dictionary has all the words now, but the highest level has
  almost 4,900 of them and would take up most of a user's 200 lists and sections.
- **New words ordered by known parts:** within an HSK level, words whose parts are known first and lookalikes apart.
- **Writing new characters with a finger:** good for remembering their shape, but it needs stroke data. Left out of the tries for now.
- **Reading drawn characters on the device:** free and faster than [AI](concepts/ai.md#drawn-characters). `mmah.json` of
  [HanziLookupJS](https://github.com/gugray/HanziLookupJS) has the strokes of 9,507 characters in 0.8 MB (Arphic Public License). It needs our
  own matching that ignores the order of strokes: the code of that library depends on it and is GPL.
- **Text from a photo:** a menu or sign straight into the reader. Not needed, as iOS can copy text from photos.
- **Further examples for an entry:** [Explain](business-logic/dictionary.md#explaining-and-comparing-words) writes one only if the entry has none, and that is enough.

### Technical improvements

None of these blocks the product work.

- **Pre-releases:** Drizzle is pinned to `1.0.0-rc.6` until 1.0 is final. Elysia 2 is
  a release candidate; move to it once it is final.
- **Clearing the dictionary** (`clear dictionary --force`) still deletes every
  flashcard and all AI, custom and corrected entries. It is meant for a full reset.
- **Login rate limiting:** Better Auth warns when it cannot determine the client's
  address, and then counts all users together. Check the Fly logs for this
  warning; if it appears, configure the header that Fly sends.

- **Hardening:** forbid inline scripts, because the AI key is in local storage; pin the action of the deploy
  workflow to a commit; copy the database before migrations run.
- **Large screens:** `Review`, `Library`, `ReaderTexts` and `ToneTrainer` still hold much logic that does not need the DOM. Move it to `src/lib` when
  one of them is changed anyway.
- **"+" on the words of a word's parts** also shows for words that are in the library already. The API would have to say which are.
- **Tests in one process:** plain `bun test` without `--parallel` fails two tests in `tones.test.ts`, because all files then share one
  database. `verify` runs them in parallel and passes.

### Possible optimizations

Measured but not built. Take them up only if the problem shows on the iPhone.

Times are from December 2026, in Edge with the CPU slowed down four times.

- **Even lighter cards.** Scrolling through 15,000 px of full cards takes about 3.3 s, a third less than before the cards got
  their own icons and lighter tags. What is left is mainly styles and layout. Compare versions only in turns: the same code
  varies by a third between runs.
- **Statistics with a very long history.** 100,000 saved answers, many years of learning, take
  0.18 s on a desktop, mostly to read the rows. A cache could
  become wrong after undo, reset or changed time, so there is none.
- **A smaller start.** The start code is 570 kB (184 kB compressed). The library and review are loaded right after it. The
  largest parts are Svelte, Skeleton and the virtual list, which the search needs too.
- **Review with thousands of due words.** With 4,000 due, `/flashcards/scheduled` takes 1.3 s on a desktop without slowing it down, instead of 0.2 s
  without `intervals`: it calculates the next intervals of all cards in advance. Normal daily reviews do not notice it.

### Concept topics still to discuss

- **Session length:** 17 seconds per prompt is a guess, raised from ten and then 15 after real use; compare it again.
- **Getting to know new words:** whether five prompts for each, the distances between the tries and repeating a wrong one until it is right fit; compare after
  real use.
- **Custom entries:** should users be able to write their own entries? The app
  has no screen for this today. If so, who may correct them?
- **Dictionary quality:** whether the words of HSK 5 to 9 also need their most important meanings put first by hand, as those of [HSK 1 to 4](dictionary-data.md#files-made-by-hand). So
  far, only the ones that looked wrong were corrected.
- **AI features:** which action comes next; whether and where to save comparisons.
- **AI search:** what a good result looks like, and how to handle wrong or invalid results.
- **Checking spoken tones:** the limits come from synthetic voices; compare them again after real use, also which level of strictness should be the default, above all for pairs
  and neutral endings.
- **Natural voice:** compare after real use how clearly it speaks tones, whether six voices are the right ones, and what it costs in battery and heat during a long text.
- **Pronunciation practice:** whether it stays separate or becomes part of
  Speak reviews.
