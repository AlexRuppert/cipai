# Roadmap: gaps between intent and implementation

This lists where the code does not yet match the [concepts](concepts.md). When a
gap is closed, remove it here and update [business logic](business-logic.md) in the
same change.

## Milestone 1: working flashcards and reviews

Complete since 2026-12-25: adding words, sessions, ratings and rescheduling, undo, and
resetting or removing a word. See [testing spaced repetition](development.md#testing-spaced-repetition).

## Open

The order implies no priority.

### iPhone app

| Intended | Today | Source |
| --- | --- | --- |
| Pronunciation practice works in the installed app. | iOS may refuse speech recognition in home-screen apps. The app then says so and suggests the browser. | [recognition-errors.ts](../src/lib/speech/recognition-errors.ts) |

### AI

The rules are in [concepts](concepts.md#ai). Explaining and comparing words, memory aids and texts are built; the rest is not detailed yet.

| Intended | Today | Source |
| --- | --- | --- |
| AI explains sentences, also in the reader, and creates fitted examples. | AI searches, explains and compares words, writes texts and suggests memory aids for words and characters. An example is only added where the entry has none. | [llm](../src/lib/llm) |

**Ideas for later,** not planned in detail:

- **Explain a sentence in the reader:** a tap gives a translation, the grammar pattern that makes the sentence hard, and
  words used in an unusual sense. Only that sentence is sent, and the user must see that it goes to AI.
- **"Why do I mix these up?":** a compare button in practice, where similar words are already shown with the answer.
- **Word families:** for a character such as 电, one line on how its meaning runs through 电脑, 电影 and 电话. It
  uses nothing personal, so it can be shared and paid for once.
- **Text from a photo:** a menu or sign goes straight into the reader. iOS can already copy text from photos, so try
  that with paste first.
- **Fill-the-gap practice:** AI writes sentences with one of the user's words missing. The app knows the answer, so AI
  gives no feedback.

### Ideas for later

Not planned or decided; discuss before building.

- **Grammar:** lessons, exercises, learning material and lookups. Needs deep planning and detailing first.
- **Backup of own words and progress:** export and import again, so that a backup stays loadable as the app
  develops (best effort). Today a [backup can be saved but not loaded](business-logic.md#import-and-export).
- **Word lists:** import and manage lists such as HSK levels or words on a topic, perhaps in folders or nested
  tags; how is open. Today there is a flat set of tags, an HSK level filter and a one-time
  [import of words](business-logic.md#import-and-export).

### Technical improvements

None of these blocks the product work.

- **Pre-releases:** Drizzle is pinned to `1.0.0-rc.6` until 1.0 is final. Elysia 2 is
  a release candidate; move to it once it is final.
- **Clearing the dictionary** (`clear dictionary --force`) still deletes every
  flashcard and all AI, custom and corrected entries. It is meant for a full reset.
- **Login rate limiting:** Better Auth warns when it cannot determine the client's
  address, and then counts all users together. Check the Fly logs for this
  warning; if it appears, configure the header that Fly sends.

### Possible optimizations

Measured but not built. Take them up only if the problem shows on the iPhone.

Times are from December 2026, in Edge with the CPU slowed down four times.

- **Even lighter cards.** Scrolling through 15,000 px of the library, about 20 screens, takes about 2.3 s of
  work, half of it Svelte creating cards and a quarter styles and layout. Popups are
  created on the first tap and no longer count.
- **Statistics with a very long history.** 100,000 saved answers, many years of learning, take
  0.18 s on a desktop, mostly to read the rows. A cache could
  become wrong after undo, reset or changed time, so there is none.
- **A smaller start.** The start code is 495 kB (157 kB compressed). The largest parts are
  Svelte, Skeleton and the virtual list, which every main screen needs.

### Concept topics still to discuss

- **Well-known words at the end of a session:** one or two that are not due yet, as a
  safeguard. Doubtful, because a higher retention does this for every word.
- **Session length:** 15 seconds per prompt is a guess, raised from ten after real use; compare it again.
- **Custom entries:** should users be able to write their own entries? The app
  has no screen for this today. If so, who may correct them?
- **Dictionary quality and seeding:** which sources to use, and how good the
  definitions, examples and ranking need to be.
- **AI features:** which action comes next; "Explain" in reviews after the answer; whether and where to save comparisons; where fitted examples go for a word that is not in the library.
- **AI search:** what a good result looks like, and how to handle wrong or invalid results.
- **Checking spoken tones:** the limits come from synthetic voices; compare them again after real use, also which level of strictness should be the default, above all for pairs
  and neutral endings.
- **Pronunciation practice:** whether it stays separate or becomes part of
  Speak reviews.
