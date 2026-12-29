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

### Reader mode

Wanted next; the details are still to discuss.

- **More room to read:** an open text hides the footer, as a review session does. An arrow at the top left goes back to the list of texts, with the footer.
- **[Hearing a text](business-logic/reading.md#hearing-a-text),** whose controls are messy today:
  - A mode that does not go on by itself: it reads a sentence and moves to the next one only when the user says so.
  - **Repeat** needs a longer pause between the repetitions.
  - The controls are too crowded on an iPhone and need a new layout.

### AI

The rules are in [concepts](concepts/ai.md#ai). What they describe is built.

### Grammar

The intent is in [concepts](concepts.md#grammar). Built: the list with search and filters, the card, missing words, learning states with a suggestion, practice rounds, links from word cards and sentence explanations, AI texts that use chosen points, and practice with AI sentences from the user's words, with texts for all 173 points of the
[catalogue](grammar-catalogue.md).

**Later:** building sentences.

### Mix-ups

Wanted next. The intent is decided and in [concepts](concepts.md#mix-ups); nothing of it is built. Today the app only knows that an answer was wrong. Two steps:

1. **Remember and reuse:** store wrong choices, find the pairs and when they are solved, let the user remove one, and offer them as wrong answers in practice and as duels in AI exercises.
   Tries choose their wrong words in `IntroductionService.wrongWords`, and [WordTry.svelte](../src/components/WordTry.svelte) passes on only whether the answer was right. Duels take
   their pairs from `findSimilar` in the [mixed practice service](../src/server/api/flashcards/mixed-practice.service.ts).
2. **"Untangle"** and its place in More and at the end of a session, once real use shows that enough pairs come together.

To settle when building: where the user sees and removes pairs before step 2, and whether mix-ups are part of a backup.

### Idea backlog

The user likes these, but they are not in focus. Do not start them without being asked.

- **My sentence,** once the learner has made more progress: the user writes a sentence with a given word. AI first marks only where something is wrong, and the user
  tries again. Then it shows the smallest correction, one reason and the grammar point.
- **Retell a text:** after reading, the user retells it in two or three sentences, with its key words as support. AI says what was missing and corrects at most three things.
- **A mission,** preferred to a goal text: the words for a situation lead to a short dialogue and then a role-play of about six turns with a goal, such as ordering a mild broth.
  It ends with up to three corrections and the words that were lacking.
- **A goal text:** the user picks a text they want to read, and the app offers the words that raise its known share the most, in small portions. AI can write an easier version as a step in between.

### Not intended for now

The user decided against these for the time being. Do not suggest them; wait until the user brings them up.

- **Social features** of any kind, such as messages to friends or a shared bamboo grove.
- **More motivation:** a story in chapters, comparing the known share of a text then and now, or a weekly letter about what was learned.
- **Selecting in search:** adding several results to the library at once, with the selection that the library has.
- **Database snapshots for 30 days** on the existing volume in production, instead of five. The setting in `fly.toml` is only for new volumes.
- **Ready-made lists for HSK 5 to 9:** as for [HSK 1 to 4](business-logic/library.md#lists). Our dictionary lacks 61 of the words, 55 of
  them in the highest level, which has 4,876 words and would take up most of a user's 200 lists and sections.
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

### Concept topics still to discuss

- **Session length:** 17 seconds per prompt is a guess, raised from ten and then 15 after real use; compare it again.
- **Getting to know new words:** whether five prompts for each, the distances between the tries and repeating a wrong one until it is right fit; compare after
  real use.
- **Custom entries:** should users be able to write their own entries? The app
  has no screen for this today. If so, who may correct them?
- **Dictionary quality and seeding:** which sources to use, and how good the
  definitions, examples and ranking need to be.
- **AI features:** which action comes next; whether and where to save comparisons.
- **AI search:** what a good result looks like, and how to handle wrong or invalid results.
- **Checking spoken tones:** the limits come from synthetic voices; compare them again after real use, also which level of strictness should be the default, above all for pairs
  and neutral endings.
- **Pronunciation practice:** whether it stays separate or becomes part of
  Speak reviews.
