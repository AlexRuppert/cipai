# Overnight run, 24 December 2026

## Summary

**New to use**

| Feature | Where |
| --- | --- |
| Search while typing, everyday words first | Search |
| New words made of characters you know | Empty search screen, end of a session |
| Read a Chinese text and add its unknown words | More, "Read a text" |
| Tone trainer | More, "Train tones" |
| Statistics with charts, milestones and bamboo | More, "Statistics" |
| Filter and sort words, change skills for many | Library, "Filter" |
| Read, Speak and Listen on or off per word | Library, tap the bars on a card |
| Own notes | Library card, "More actions"; review, for words often forgotten |
| Sessions limited to tags | Review, tag icon |
| Practice of words often forgotten | End of a session |
| Weekly rhythm, off until chosen | Settings, "Motivation" |
| Stroke order, tracing, own words with a character | Tap a character |
| Correct AI entries | Bottom of the card, review answer; other entries with the CLI |
| Import a word list, export for Anki, backup | Settings, "Your words" |

**More reliable.** Answers survive a bad connection and count once. Undo is exact. The login no
longer ends after seven days. Two devices with one account work together.

**Taking it over.** Stop the development server and copy the folder `sqlite`, because the
server applies six new migrations. Then, in `C:\github\cipai`:

```sh
git merge overnight
bun install
bun run seed:generate
bun run cli repair pinyin
bun run cli seed phrases --update
```

The steps for the server are in the [production to-do](production-todo.md).

**Not checked.** Nothing was tried on an iPhone, in Safari, with a real voice or in Anki.

**To decide**

- Messages such as "Added to Library" cover the main button of a review for about five seconds.
  At the top they would cover the search field and Undo instead.
- The AI key stays on the device when another user signs in.
- A backup cannot be restored in the app yet.

## About this document

What was built and fixed without supervision, so that each part can be kept or removed.
The [concepts](concepts.md) do not list these decisions yet: add those worth keeping.

**Removing a feature.** Each has its own commit, but later work changed the same files. Tried at the end
of the night: only the newest commit reverts without conflicts, and features before "One calm app" have
many. So "Revert the commit" below names what to take out; it is not one command. The easy way:

- To only hide a screen, delete its line in `MORE_GROUPS` in `src/App.svelte` (reader, tones, statistics).
- To remove a feature, ask Claude to do it, with its section here as the description. Decide about all
  features first, and start with the newest.
- Never remove a folder in `drizzle/migrations` that a database has already applied, although `git revert` does so. Keep
  the folders, change only the schema and run `bun run migration:generate`; it then writes a
  migration that drops the table or column.

## Features

### Filter and sort the library

**What and why.** The library and the scheduled view can show just the words you care about:
by tag, by how well they are known, by skill (for example "Listen is shaky", or "Speak is
due this week"), often forgotten ones, AI entries and words without tags. The library can
also be sorted by next review, least known, most forgotten or pinyin. Until now there was
only the text search.

**Where.** Library, the row below the search. One tap on a tag filters. "Filter" opens a
panel with everything else. The number of words follows the filter, and "Clear filters" is
next to it. At the end of the panel, "With these words" chooses skills for all of them or exports them.

**Main files.** Rules: `src/lib/flashcard/filter.ts`. Server: `find` in
`flashcards.service.ts`. Screen: `Library.svelte`, `LibraryFilterBar.svelte`,
`LibraryFilterPanel.svelte`, `FilterChip.svelte` and `src/stores/library.ts`.

**Dependencies, migrations.** None. The unused `tagNames` parameter of the library request
is gone.

**Decisions.**

- Several tags show words with any of them. A switch next to the number changes this to all.
- A word is as well known as its weakest answer reviewed so far. New means never reviewed.
- Often forgotten means that one answer was forgotten at least twice.
- The scheduled view keeps its order by day and has no other.
- One filter for both views. View, text and filter stay while the app is open, but not after a
  restart, because an old filter would look like missing words. The order is remembered on
  the device.
- A card that no longer fits, for example after removing its tag, stays until the next load.

**Limits.** The filter needs the server, like the rest of the library. With 3,000 cards it
took about 55 ms on this computer; the unfiltered library skips that work. A text search
in the library no longer stops at 500 matches.

**Remove.** Revert the commit. Features that limit reviews to tags or practice difficult
words use `find` too, so remove those first.

### Review only some words

**What and why.** A review can be limited to tags or to what the library filter shows,
for example the words for the next trip. Reviewing everything stays the default and takes no extra
tap.

**Where.** The tag icon at the top of a review before the first answer, if a due word has a tag. Or filter or search the
library and tap "Review these". The top of the review shows what it is limited to;
"All words" next to it goes back.

**Main files.** `session-plan.ts`, `load-session.ts` and `next-steps.ts` in `src/lib/flashcard`,
`Review.svelte`, `ReviewTagsDialog.svelte`, `Library.svelte`.

**Dependencies, migrations.** None.

**Decisions.**

- Several tags mean words with any of them, as in the library.
- The limit lasts for this visit only. A forgotten limit would hide due words.
- The end screen counts the chosen words and all words separately.
- With the library filter "Skill", only that skill is asked.

**Limits.** A session limited by "How well known" can lose words while reviewing, because
their level changes. Choosing tags starts a new session; answers already given stay saved.

**Remove.** Revert the commit, which also has the practice below.

### Practice words you often forget

**What and why.** Some words do not stick. This shows them again with their answer, then asks
each until it was right twice. It also shows words from your library that are easy to mix up
with them, such as 买 and 卖.

**Where.** At the end of a review, once nothing is due: "Practice words you often forget".
Or in the library with the filter "Often forgotten": "Practice". Both appear only if there are
such words.

**Main files.** `practice.ts` and `similar-words.ts` in `src/lib/flashcard`,
`practice.service.ts` on the server (`GET /api/flashcards/practice`), `StepButtons.svelte`.
The review screen is the same one.

**Dependencies, migrations.** None.

**Decisions.**

- Practice does not change the schedule or the history. Being right minutes after seeing the answer
  says little about next week, but the schedule would take it as a success and wait longer. This
  differs from an early review, which concepts lets count: there, the answer was not just shown.
- Words that are due are left out: practicing first would make their review too easy.
- Difficult means forgotten at least twice and still Shaky or Familiar. A word that is
  learned leaves the group by itself.
- Only the skill that was forgotten most often is practiced, to keep it short.
- "I knew it" and "Not yet" replace the ratings, because there is nothing to schedule.

**Limits.** "Easy to mix up" compares sound and characters only. The app does not know which words you really confused,
and it does not see that characters such as 己 and 已 look alike. Practice is not saved, so leaving it starts over.

**Remove.** Revert the commit.

### Turn Read, Speak or Listen on or off

**What and why.** Someone who only wants to read a word no longer has to speak and hear it too.
Each skill can be turned off for one word, for many at once, or for all words added from now on.

**Where.**

- One word: tap the bars on its library card and use the checkboxes. A skill that is off is crossed out
  on the card.
- New words: Settings, "Skills for new words".
- Many words: Library, "Filter", then "Choose skills" at the bottom. It changes
  the words that fit the filter and text search, or the whole library without them.

**Main files.** Rules: `src/lib/flashcard/skills.ts`. Server: `setSkills` in
`flashcards.service.ts` (`PUT /api/flashcards/:id/skills` and `PUT /api/flashcards/skills`). Screen:
`KnowledgeStrip.svelte`, `SkillDetails.svelte`, `SkillChips.svelte`, `SkillsDialog.svelte`.

**Dependencies, migrations.** None. The new setting is part of the stored JSON.

**Decisions.**

- One skill always stays on. A word without any would never come up.
- What you learned is kept while a skill is off. It continues when you turn it on again.
- Turning off Read before it is learned starts Speak and Listen the day after the last review,
  because Read has just shown their answers. A word never reviewed starts with them at once.
- A reset keeps the choice, because it is not learning progress.
- Changing many words sets the same skills for all of them. This replaces choices on single cards.
- Undo takes back the answer, not the choice of skills.

**Limits.** Changing many words cannot be undone in one step. If two devices change the same card,
the last change wins for all three skills. There is no filter for words with a skill turned off.

**Remove.** Revert the commit. Skills that are off by then stay off, so first turn all of them on for
the whole library.

### Statistics

**What and why.** Shows how the learning goes: three numbers first (known words, reviews in the last
and next seven days), then

- reviews per day for 30 days, or per week for 12 months;
- reviews already scheduled for the next four weeks, so that a pile-up is visible early;
- words at each level, from New to Strong; a tap shows them in the library;
- how often you remembered learned words in each skill, next to the retention you chose;
- how the library and the known words grew;
- the five words you forget most, with a button to practice them.

It only reports. It has no grades or streaks.

**Where.** More, "Statistics". Tap or drag along a chart for the values of a day. "Numbers" below a
chart opens them as a table, which is also what screen readers get.

**Main files.** Calculation: `src/lib/statistics`. Server: `src/server/api/statistics`
(`GET /api/statistics?timeZone=...`). Charts: `src/lib/charts`, `Chart.svelte`,
`ChartSection.svelte`, `LevelBars.svelte`, `RememberedBars.svelte`. Screen: `Statistics.svelte`.

**Dependencies, migrations.** Apache ECharts (`echarts`), which brings `zrender` and `tslib`.
`bun audit` reports nothing in them. No migration.

**Decisions.**

- A review is one prompt, however many answers it has. Past and coming reviews are counted alike.
- Known means at least Familiar: the word lasts a week or longer. As in the library, the weakest
  answer decides.
- What you remember counts only learned answers that were due, from the last 90 days. First
  answers, early ones and repeats in the same session would distort it. Below 20 answers it says that
  this is too few, and a difference to your choice is only named if chance hardly explains it.
- Days follow the time zone of the phone. What is overdue counts for today; new words are left out
  of the forecast.
- No calendar heatmap: the bars show the same, and empty squares would look like a reproach.
- ECharts is loaded only on this screen: 520 KB, 177 KB compressed. The app also stores it on the
  phone in the background, once and again only when ECharts changes. The start of the app grew by
  3 KB (1.4 KB compressed) for the menu entry and the loading of the screen.

**Limits.** Removed words, reset words and undone answers disappear from the past too. Changing the retention
does not change old reviews, so the comparison needs some weeks to follow. For answers without a
saved schedule (older ones, or after skipping time), growth of the known words is estimated from the
intervals and may be too low. With 100,000 answers the server took about 0.3 seconds on this computer.

**Remove.** Revert the commit, then run `bun install`.

### Gentle motivation

**What and why.** Shows what truly got better, and leaves you alone otherwise.

- **End of a session:** up to three words that moved up ("学习 is now Solid"), and one sentence more: a
  hard word you finally knew ("You forgot 学习 3 times before. This time you knew it."), or else words you
  kept for a month or longer.
- **Milestones** say what you can do: words you know, different characters in them, words at Strong. A new one
  appears at the end of the session that reached it; of several, only the most important.
- **Weekly rhythm:** choose how many days a week suit you. Dots show the days of this week. Every Monday
  starts fresh, and nothing says that you missed something.
- **Bamboo** in the statistics grows a segment with every five words you know.
- **Something to notice:** a character that several of your words share, another one each day.
- **After two weeks or more away,** the first card says "Welcome back! One session is enough for
  today."

**Where.** The end of a review; More, "Statistics", "What you have achieved"; More, "Settings",
"Motivation", with one switch for all of it and the weekly rhythm.

**Main files.** Session: `src/lib/flashcard/highlights.ts`, `SessionSummary.svelte`,
`SessionProgress.svelte`, `Review.svelte`. Milestones: `src/lib/statistics/progress.ts`,
`progress-texts.ts`, `bamboo.ts`, `progress.service.ts` (`GET /api/statistics/progress`). Screen:
`Achievements.svelte`, `Bamboo.svelte`, `WeekDots.svelte`.

**Dependencies, migrations.** None. Two new settings: `encouragement` (on) and `weeklyDays` (0, no
plan).

**Decisions.**

- No points, streaks, reminders, sounds or popups, and no extra tap.
- Nothing rewards speed: the first review of a word is never praised, and milestones count only words that last for a
  week or longer.
- Milestones and bamboo use your best time so far. Forgetting a word takes nothing away.
- If only one skill moved up, it is named ("猫: Read is now Familiar"), because the weakest skill
  decides the level of the word and would often hide the progress.
- Nothing is stored. After an undo, the milestone it caused is gone as well.
- The end screen does not wait: the words come from answers already saved, and milestones are loaded
  after the buttons are there. They appear below, so that they normally move no button.
- The rhythm is off until you choose one. More days than planned are welcome but not praised.

**Limits.** Removing or resetting a word, or turning a skill off, can take back a milestone and some
bamboo. Dates of milestones before this version can be a little off where old answers have
no saved schedule. If the end screen is longer than the phone, a new milestone is below the
buttons and needs scrolling.

**Remove.** Revert the commit. To only hide it for everyone, set `encouragement` to `false` in
`src/lib/settings/user-settings.ts`.

### Faster search with better order

**What and why.** The everyday word now comes first much more often: "eat" finds 吃, "why" 为什么,
"you" 你, "teacher" 老师 among the first two. The dictionary is also searched while you type, so
there is no need to tap the search key.

**Where.** Search. Type two letters or one Hanzi and pause briefly. AI is still only asked when you
submit.

**Numbers.** Measured on this computer; the server and phones are slower.

| | Before | After |
| --- | --- | --- |
| Expected word first, of 120 typical searches | 72 | 112 |
| Server time per search, average | 26 ms | 14 ms |
| "shi", "hao" and other common syllables | 30 ms | 7 to 12 ms |
| Same search again, or going back | new request | no request |
| Response, compressed | 3 kB | 3 kB |

**Main files.** Order: `search-ranking.ts` next to `phrases.service.ts`, which finds the words.
Frequencies: `rankByFrequency` in `src/seeding/seed-transform.ts`. Screen:
`SearchDictionary.svelte`, `typed-search.ts` and `result-cache.ts` in `src/lib/search`. Examples:
`scripts/search-examples.ts`.

**Dependencies, migrations.** No dependency. One migration (`search_index`) adds an index, which
makes the database about 7 MB larger.

**After merging.** The better order needs new frequency numbers in the database. Run
`bun run seed:generate`, `bun run cli repair pinyin` and then `bun run cli seed phrases --update` (up to a
minute), in this order; for production see the
[production to-do](production-todo.md). Without this step, about 89 of the 120 examples are right, and
"New words for you" starts with single characters such as 中 and 一.

**Decisions.**

- Frequency now counts words in films and books. Until now a single character had the frequency of
  the character inside all words, so 师 came before 老师. The # number on cards changes with it.
- Characters with several readings show the usual one first: 都 is dōu, then dū.
- While typing, the results before stay until the new ones arrive. Typing does not add steps for
  going back. A search is remembered when you leave the field, not for each pause.
- After a failed search, typing does not try again until you submit, so there is one message only.

**Limits.** Eight examples still miss, such as "study" (研究 first), "river" (水), "hot" (辣) and
"language" (话), because the source lists that meaning early for a more frequent word. Preferring words
with few meanings was tried: it repairs four of these, but breaks as many others, such as "right" and
"home". Of irregular plurals, such as "children", only the ones written in an entry are found. On a slow phone most of the remaining time
is drawing the cards.

**Left out, because it brings little.** Fewer results or fields per response (it is 3 kB), cancelling
outdated requests (they are ignored), and a second index for text in the middle of pinyin.

**Remove.** Revert the commit and generate a migration that drops the index. To only stop the
search while typing, remove `onType` in `SearchDictionary.svelte`.

### Faster cards and a smaller start

**What and why.** Scrolling the library, showing search results and switching to the library are
faster, above all on a slow phone. Nothing looks or works differently.

- **Menus and popovers are created on the first tap.** Until now each card prepared about six
  of them (one per character, copy, skills, tags, "More actions"), though hardly any is opened.
- **Rare code is loaded when it is needed:** the screens Tags, Settings and Account, the color
  picker for tags and the character card. The installed app stores them in advance, so they do
  not need the network.
- **The server compresses the app's own files.** This helps on the first visit and after each
  update. If Fly already compressed them, nothing changes.

**Numbers.** Edge with the CPU slowed down four times, network delay of 100 ms, optimized build,
app stored on the device, test library. Medians of 5 to 8 runs. They vary by about a tenth, and
Safari on an iPhone will differ.

| | Before | After |
| --- | --- | --- |
| Work to scroll 15,000 px of the library | 3.1 s | 2.2 s |
| Tapping Library until cards show | 0.54 s | 0.40 s |
| Opening the app in the library until cards show | 1.06 s | 0.9 s |
| Work to show search results | 0.34 s | 0.26 s |
| Next review card, with the 0.2 s that show the rating | 0.49 s | 0.41 s |
| Opening the app in the search or review | 0.45 s, 0.65 s | almost the same |
| Start code | 633 kB | 495 kB |
| Start code and styles as sent by our server | 834 kB | 180 kB |

What each kind of popup cost, of about 3.2 s for scrolling: characters 0.4 s, and copy, skills,
tags and "More actions" 0.2 to 0.3 s each. So all of them were changed.

**Main files.** [LazyPopup.svelte](../src/components/LazyPopup.svelte), which the cards now use,
[routes.ts](../src/routes.ts) and [compression.ts](../src/server/api/compression.ts).
No new dependencies, no migrations.

**Decisions.**

- The button stays the same element when its popup is created, so focus and VoiceOver are not
  disturbed. Skeleton still does the positioning, closing and return of the focus.
- Left alone, because the gain is too small: the date library, a second drawing of the first
  library cards, and the statistics (0.18 s for 100,000 answers on this computer, mostly reading them).
- The request for the debug tools at the start stays: it also wakes the server on Fly.

**Limits.** Tried with taps and keys in Edge, not in Safari or with VoiceOver. The arrow-up key no
longer opens a closed menu; Enter, space and arrow-down do.

**To remove it,** revert the commit. The three parts are independent of each other.

### Answers survive a bad connection

**What and why.** An answer you gave is no longer lost if the connection fails, the login has
expired or the app is closed before it was saved. The phone keeps it until the server has
confirmed it.

**Where.** Nothing to do or see. In a running session, the card still comes back to be rated
again. If you do not rate it again, the kept answer is sent at the next start of the app, of a session
or after signing in.

**Main files.** `src/lib/flashcard/unsent-answers.ts`, `review` and `sendUnsent` in
`src/lib/api/flashcards.ts`; the server accepts `secondsAgo` with an answer.

**Dependencies, migrations.** None.

**Decisions.**

- An answer sent late counts from the time it was given. It is sent as an age, so a wrong clock on
  the phone does no harm. More than a year counts as a year.
- It cannot count twice: the server refuses it if the card has changed since, or if it was undone or reset since.
- Rating the card again replaces the kept answer. Resetting the word on this phone drops it.

**Limits.** If another account signs in on the same phone first, the kept answers wait up to 30 days for
yours. A review still needs a connection to load.

**How to remove it.** Delete the file and its uses in `src/lib/api/flashcards.ts`, `flashcards.schema.ts`,
`App.svelte`, `Login.svelte` and `Review.svelte`.

### Read a Chinese text

**What and why.** Paste a message, menu, song or article and see at once which words you know. It
connects the library with real Chinese and finds the words worth learning next.

- "You know 78% of this text", with a bar for known, learning and new words.
- Known words have no mark. Words you are learning are underlined (gray: not reviewed yet), new
  ones have a dashed line.
- Tap a word for its meaning, its card with the Add button, other readings and the sentence read aloud.
  The text stays visible above, so the next word is one tap away.
- Pinyin above all words, only the unknown ones, or none.
- "15 new" lists the new words, the most useful first. Choose some and tap "Add", with a tag if you like.
- "I know them" is for words you know but never added, such as 我 or 是. They count as known in
  every text from then on.

**Where.** More, "Read a text". Or paste a longer text into the search and tap "Read this text". The last
text opens where you stopped.

**Main files.** Splitting: `src/lib/reader/split-text.ts`; counting and order: `reading.ts` next to it.
Server: `src/server/api/reader` (`POST /api/reader`, `PUT /api/reader/known`) and `createMany` in
`flashcards.service.ts` (`POST /api/flashcards/many`). Screen: `Reader.svelte`, `ReaderText.svelte`,
`ReaderWord.svelte`, `NewWordsPicker.svelte`, `ReaderInput.svelte`.

**Dependencies, migrations.** No dependency. One migration (`fantastic_shinobi_shaw`) adds the table
`known_phrases` for "I know them".

**Decisions.**

- The dictionary splits the text, not the browser: `Intl.Segmenter` does not know its entries. The words
  are weighed by how frequent they are. This needs the new frequency numbers of the faster search.
- Only the Read skill decides whether a word is known here, because this is about reading.
- No word is chosen in advance. The top of the list is often words you know already, and adding them
  unseen would fill your reviews. Above ten, a note says that new words come a few at a time.
- A tapped word opens a panel below the text instead of a popup, which would cover the text and need
  an extra tap to close.
- The text is sent to our server to be split but is not stored there.

**Speed.** Splitting 5,000 characters looks up all possible words in about 40 ms on this computer. On a slowed-down one (see
"Faster cards") with a mobile network, such a text appears after about 1.7 s, of which 0.8 s is the request.

**Limits.**

- It reads the first 5,000 characters and says so if there are more.
- Splitting is a guess. Real ambiguities can go wrong: 这个人才十岁 becomes 这个 + 人才. Of about 80
  sentences tried, a handful had such a mistake.
- Names are only recognized after common family names. Others appear as single characters.
- A reading applies to the word everywhere in the text, so 长 cannot be read in two ways at once.
- "I know this" has no list of its own. Tap the word in a text to take it back.
- Loading needs a connection. Tried in Edge, not in Safari.

**Remove.** Revert the commit and generate a migration that drops the table.

### Correct dictionary entries

**What and why.** AI entries can be wrong. Everyone can now correct their meanings, measure word and
example. The dictionary is shared, so all friends see the correction, and the form says so. You as
the owner can also correct any other entry and delete AI or custom ones, in the terminal.

**Where.** "Correct" at the bottom of every AI entry, in the library, search and reader, and under
the answer in a review. Terminal: `bun run cli entries show`, `correct` and `delete`; see
[development](development.md#correcting-and-deleting-entries).

**Main files.** `entry-content.ts` and `corrections.ts` in `src/lib/dictionary`,
`CorrectionDialog.svelte`, `CorrectButton.svelte`, `phraseMaintenance.ts` (request
`PUT /api/dictionary/phrases/correction`), `src/server/admin/entries.ts`, `cli.ts`.

**Dependencies, migrations.** None.

**Decisions.**

- The button is on the card instead of in its menu, so it works the same everywhere and takes
  one tap. Only AI entries have it.
- Two people can correct different fields at the same time. If both change the same one, the
  second sees the other version and keeps one of them.
- The correction appears at once on all screens of this device. Others see it when their list
  loads again.
- Custom entries are refused in the app, because the concepts leave open who may correct them.
- Pinyin of the example can be typed with marks or numbers.
- The commands change nothing without `--force`; they show what would happen.

**Limits.** There is no history of corrections and no way back except correcting again. It is not
recorded who made one. A new AI answer can be corrected only after adding it. The list
"Easy to mix up with" shows a correction from the next session on.

**Remove.** Revert the commit. Corrections already made stay.

### Stroke order and tracing

**What and why.** See how a character is written, stroke by stroke, and trace it with a
finger. Writing a character helps to remember it and to tell similar ones apart.

**Where.** Tap a character anywhere, also in the answer of a review, then the pen button below it. The
animation starts at once. "Watch" repeats it, "Trace" starts drawing, and a third button switches
between simplified and traditional if they differ.

**Main files.** Screen: `StrokeOrder.svelte`, `StrokeBoard.svelte` and the button in
`CharacterCard.svelte`. Server: `src/server/api/dictionary/strokes`. Production file:
`scripts/generate-strokes.ts`.

**Dependencies, migrations.** `hanzi-writer` 3.7.3 (MIT, about 35 kB, kept out of the start) and, for
building only, `hanzi-writer-data` 2.0.1. `bun audit` reports nothing for either. The data package
was last changed in 2022; it is finished rather than maintained. No migration. Run `bun install`
after merging.

**Decisions.**

- The data comes from our own server, one character at a time. Seen characters stay on the
  device, so their strokes are not requested again.
- For production, all characters are packed into one file of 15 MB, which makes the image that much
  larger. `bun run build` makes it, so a deployment needs no extra step.
- Tracing is not a review. It changes no schedule, and mistakes are not counted.
- A wrong stroke says "Not quite, try again", or that only the direction is wrong. After two, the
  right stroke is shown.
- With reduced motion, nothing moves: each tap on "Next" shows one more stroke.
- The license of the data requires its text to be passed on. It is linked at the end of Settings
  and in the README.
- Reviews have no button of their own, because tapping a character already leads there.

**Limits.** About 9,500 characters have data. Of the 3,795 in the 20,000 most frequent
words, 8 are missing. Of their traditional forms, about 5% are, mostly unusual variants such as 綫. The
card then says that there is none. The order can differ from what is taught in Taiwan or Hong Kong. Tracing was tried with simulated touches, not
on an iPhone.

**Remove.** Revert the commit and run `bun install`.

### Your own notes and memory aids

**What and why.** Each word in your library can have a note of your own, such as "看 = a hand over an
eye" or where you met the word. A memory aid you made up yourself helps most with a word that
does not stick.

**Where.** The "More actions" menu of a library card, "Add a note". A note is shown on the card and with the
answer in a review, and a tap on it changes it. If a word without a note was forgotten twice or more, the
answer in a review offers one.
The text search of the library also looks in your notes.

**Main files.** Rules: `src/lib/flashcard/notes.ts`. Server: `saveNote` and `searchNotes` in
`flashcards.service.ts` (`PUT /api/flashcards/:id/note`). Screen: `NoteDialog.svelte`,
`CardNote.svelte`, `FlashcardMenu.svelte` and `src/stores/notes.ts`. The form shares its frame,
`FormDialog.svelte`, with the correction of AI entries.

**Dependencies, migrations.** No dependency. One migration (`mushy_frightful_four`) adds the column
`note` to the flashcards; no data is changed.

**Decisions.**

- Only you see your notes. They never appear with the question, because they would give the answer away.
- Plain text with line breaks, up to 500 characters. A longer text is not cut off: the form says how
  much is too long.
- A note stays when the word is reset. It is deleted when the word is removed, and the question
  before removing says so.
- If saving fails, the form stays open with your text. If the note was changed on another device
  meanwhile, you see that version and choose.
- The library shows the whole note, so that you can see why a search found the word.
- A search for several words finds a note that has all of them, but not one word in the note
  and another in the meaning.

**Limits.** "Cancel" drops what you typed without asking. The word cards in the dictionary search and the
reader do not show notes. The keyboard should open by itself on the iPhone, but this was only tried in
Edge.

**Remove.** Revert the commit and generate a migration that drops the column. This deletes the notes.

### New words from what you know

**What and why.** Characters return in many words. Whoever knows 电脑 and 说话 nearly knows 电话.
Cipai now shows these connections and uses them to suggest what to learn next.

- **Character card.** Tap a character, for example 学: "Your words with 学: 学生, 学校, 同学", and below it a few
  frequent other words, each with a button that adds it. A tap on a word opens its entry on top.
- **New words for you.** Three suggestions, each with its reason: "You know 电 from 电脑 and 话 from 说话". The
  plus adds the word with one tap; the menu next to it has "I know it" and "Not now".
- **Empty library.** A list of the 40 most common words. Choose several, then add them or mark them as known.

**Where.** Any character, also in the answer of a review. The suggestions are on the search screen while nothing is
typed, below the recent searches, and at the end of a session when nothing is due. There, "Learn it now" starts with
the word just added. A tap on the heading folds them away until you open them again.

**Main files.** Rules: `src/lib/suggestions`. Server: `src/server/api/suggestions` (`GET /api/suggestions`,
`GET /api/suggestions/character`, `PUT /api/suggestions/skipped`). Screen: `Suggestions.svelte`,
`AddableWord.svelte`, `CharacterWords.svelte`, `WordPopup.svelte`. The list to choose from is that of the reader,
now called `NewWordsPicker.svelte`.

**Dependencies, migrations.** No dependency. One migration (`pretty_vance_astro`) adds the table
`skipped_phrases` for "Not now". It needs the new frequency numbers of the faster search.

**Decisions.**

- A character counts as known only in the same reading: 行 in 银行 does not help with 行为.
- Words you never reviewed do not make their characters known. The character card lists them anyway.
- Very common words such as 我们 or 是 are suggested even without known characters, but later in the list.
- "Not now" hides a word for 30 days, not forever. It and "I know it" can be undone at once.
- Suggestions come only from the original dictionary, never from what other users added with AI.
- If the suggestions cannot be loaded, they are simply missing.
- The character card is now never higher than the space on the screen and scrolls inside. Its list of components is
  lower than before, to leave room for the words.

**Checked.** The first 40 to 60 suggestions were read for an empty library, the test library, and users who know the 1,500 or
5,000 most frequent words. On this computer, with the full dictionary, the suggestions take about 13 ms, the words of a character
5 ms, and 17 ms for a rare one.

**Limits.**

- What is offensive or a name is guessed from the English text, so an odd word can still slip through.
- Frequency comes from films, books and news. Users who know much see many business and news words.
- Some entries have an unusual meaning first, such as 中 as zhòng, "to hit the mark".
- Tried in Edge, not in Safari.

**Remove.** Revert the commit and generate a migration that drops the table.

### Train your ear for tones

**What and why.** You hear a word and tap the tones you heard. Most words have two syllables, because pairs of tones are
harder to hear than single ones. A round has ten words and takes a few minutes. There is no timer and there are no points.

After each answer you see the right tones, how the pitch moves, the word and its meaning. After a mistake you can also hear a
real word with the tones you chose, to compare. Pairs you mix up come more often. A table shows which pairs you hear with certainty.

**Where.** More, "Train tones".

**Main files.** Rules: `src/lib/tones` (`tones.ts` for what is heard, `training.ts` for rounds and progress). Server:
`src/server/api/tones` (`GET /api/tones/words`). Screen: `ToneTrainer.svelte`, `ToneQuestion.svelte`, `ToneChoice.svelte`,
`ToneContour.svelte`, `ToneOverview.svelte`, `VoiceHelp.svelte`.

**Dependencies, migrations.** None.

**Decisions.**

- Your answer is compared with what is spoken, not with what is written. 你好 is written nǐ hǎo but spoken ní hǎo, so 2 – 3 is
  right. The same goes for 不 and 一. The app explains each such change.
- That is why the pair 3 – 3 is missing: nobody says it.
- Words that people pronounce differently are never asked, such as 知道, 出来 or 一个. Neither are words with
  several readings, because the voice might choose the other one, nor AI entries, whose tones may be wrong.
- Words come from your library first, then from the 8,000 most frequent ones. A word heard lately waits.
- A pair is certain after four right answers in a row, or with one mistake in the last five. It then comes rarely.
- A wrong answer is compared with a whole word. The voice cannot say just any syllable in any tone.
- It changes neither your review schedule nor your history. The progress stays on this device only, and Safari may
  delete it. That would only mean starting the table again.

**Checked.** The most frequent words of each pair, about 600, were read through for tones that differ from speech. With the full
dictionary, the request takes about 20 ms on this computer. The screen was tried in Edge with a replaced voice, so what the
voice really says was not heard.

**Limits.**

- The voice decides how a word sounds. If one seems wrong, add it to the list `VARYING` in `tones.ts`.
- Without a Chinese voice there is nothing to hear. The screen then explains how to add one.
- The app cannot notice silent mode. "Nothing to hear?" below each word has tips.
- When another account signs in on this device, the progress is deleted.

**Remove.** Revert the commit. Nothing stays on the server.

### Import a list, export your words

**What and why.** Words from a teacher, a textbook or Anki get into the library in one go, and your own words can leave
the app: for Anki, or as a backup for your own safety.

- **Import.** Paste a list or open a text file. One word per line, with pinyin and meaning if there are any. The app shows
  what is new, what you already have, what is not in the dictionary, and words with several readings, such as 长. Then add
  the chosen ones, with a tag if you like.
- **Export for Anki.** A text file with Hanzi, pinyin with tone marks, meaning, example, note and tags.
- **Backup.** One JSON file with your words, notes, tags, schedules, all answers, known words and settings.

**Where.** Settings, "Your words". To export only some words, open "Filter" in the library; the button at the end of the panel
exports the words that are shown. On the iPhone, the share sheet opens; choose "Save to Files" or send the file.

**Into Anki.** Choose File, Import, and check which column belongs to which field. The simple note type "Basic" has only two
fields, so first create one with a field for each column you want. Tags are set by themselves.

**Main files.** `src/lib/transfer`: `word-list.ts` (reading a list, finding the reading), `anki.ts`, `save-file.ts` (share sheet or
download). Server: `export.service.ts` (`GET /api/flashcards/export` and `/backup`) and `ReaderService.findListed`
(`POST /api/reader/words`). Screen: `ImportWords.svelte`, `ImportInput.svelte`, `SaveFileButton.svelte`.

**Dependencies, migrations.** None.

**Decisions.**

- **A backup cannot be loaded into the app yet.** That would have to write schedules and history and recreate AI entries that are
  missing. I left it out rather than build it half. The file has a version number, so it can be added later.
- All new words of a list are chosen in advance, unlike in the reader, because you picked them yourself by making the list.
- Pinyin or meaning in the list decides between readings. If that is not enough, you choose. If you already have one of
  the readings, the app takes that one.
- Pinyin and meaning always come from the dictionary, not from your list. Unknown words are only listed; tap one to search for it.
- The meaning, notes and tags of an imported file are not taken over.
- No CSV export, because nobody asked for it. An import may use commas.
- The backup leaves out what only "Undo" needs, and the AI key, which is stored on the device only.

**Speed.** A list of 2,000 words is sorted after about 0.2 s on this computer.

**Limits.**

- At most 2,000 words and 200,000 characters at once. The app says so if there are more.
- If a line without pinyin or English has several words, each is added. In other lines only the first Chinese word counts.
- A proverb with a comma is found only in files with tabs, such as the export of this app.
- If the pinyin in your list differs from the only reading in the dictionary, the app does not point it out.
- If loading the file takes long, the iPhone may want a second tap. The button then says "Ready. Tap to save".
- The share sheet was only tried with a replaced one in Edge, and the file was not opened in Anki itself. Its format follows the
  [documentation of Anki](https://docs.ankiweb.net/importing/text-files.html).

**Remove.** Revert the commit. Nothing stays on the server.

### One calm app

**What and why.** The features above were built one by one. This goes over all screens together, so that
each has one obvious next step and the same thing looks and is called the same everywhere. Nothing was
removed, but some things are quieter.

- **End of a session.** One result, up to three words that moved up, one more good thing, and the first three
  forgotten words ("Show all" has the rest). While something is due, only the next session is offered. "Next 2
  days", practice and one suggested word appear once nothing is due.
- **Library card.** The light bulb is gone; "Add a note" is in the "More actions" menu.
- **Review.** No light bulb with the answer. The tag icon goes away after the first answer.
- **Suggested words** take half the height: a plus, and a menu for "I know it" and "Not now".
- **More menu.** Three groups: learn, look back and organize, settings.
- **Settings.** Reviews and motivation first, shorter explanations, no introduction.
- **Statistics.** Words first (levels, often forgotten), then the charts. Without a weekly plan, it no longer
  counts the days of this week.
- **Empty library.** The review says so and leads to the search, instead of "Nothing is due" and two buttons that lead nowhere.
  After adding all everyday words, "Start learning" replaces an empty screen.
- **Tags.** "Delete filtered" was always visible and deleted every tag if nothing was searched. Now "Delete
  these 3" appears only after a search. The question before deleting looks like the others in the app.
- **Same words everywhere.** A note is always a "note", "I know it" marks a word as known, and "practice" means only
  the extra practice that leaves the schedule alone. "Your words with 学" replaces "You know 学 from", because the list
  also has words you never reviewed.

**Taps.** Adding a word from the search, doing a review and looking up a character take as many taps as before the
night. Adding a note takes one more than it did in the first version of that feature.

**Main files.** `next-steps.ts`, `highlights.ts` and `SessionSummary.svelte`; `App.svelte`, `Settings.svelte`,
`Statistics.svelte`, `Tags.svelte`. Shared parts that replace copies in several features: `Notice.svelte`,
`WordLines.svelte`, `AddableWord.svelte`, `BottomSheet.svelte`, `TagChips.svelte`, `NewWordTags.svelte`,
`src/lib/clipboard.ts`. For later checks, `bun run ui` has `text`, which prints a screen as text, and `--empty`.

**Dependencies, migrations.** None.

**Limits.** Judged by text, sizes and HTML in Edge, not by sight or on an iPhone.

**Remove.** Revert the commit before those of the features above.

## Fixes

### Review of the "ux" commit

- A tag created while adding a word was shown as chosen, but the new card did not get it.
- A review card could come back with its answer already open after a failed save.
- The end of a session could say that nothing is due although prompts were waiting.
- A card removed or changed while the library was loading came back, or showed its old state.

### Scheduling of reviews

- "Continue with the next 2 days" asked Speak and Listen of a word right after its Read
  answers had shown them. They now come the next day at the earliest.
- What is due was decided by the clock of the phone. If it was slow, a word just added was
  missing from the review. The server now sends its time along.
- If the clock of the server was set back after a review, answers could not be saved and
  the review could not be loaded until it had caught up.

A test with random ratings, delays and retention levels checks the scheduling rules.

### Review sessions, undo, reset and remove

- Undo restores exactly what was there before the answer. Until now the number of
  forgotten answers and the learning step could be wrong, above all at Thorough, and a new
  word moved to the end of the waiting ones. For this, each saved answer now keeps a
  copy of the schedule before it (migration `sticky_catseye`, one new column). Answers
  saved before the update cannot be undone.
- A word removed on another phone came back in the running session again and again, so the
  session could not be finished.
- After a reset or undo on another phone, this phone could undo or repeat the wrong
  answer. The server now notices.
- The server accepted answers for Speak and Listen while they were still locked.
- A double tap on "Show me" skipped the new word unseen, and one on "Ask me later" showed the
  next answer. The second tap is now ignored for 300 ms.
- A new word without Read took the room of six prompts instead of four in a session.

A test with random answers, undos, resets and removals checks that undo is exact and that the
schedule matches the history. To remove the exact undo, revert the commit and generate a
migration that drops the column.

### Bad connections, long breaks and updates

- Everyone was signed out seven days after the login, even when using the app daily. Using the
  app now extends the login.
- Leaving the review within 0.2 seconds of the last rating dropped that answer.
- Leaving and reopening the review while an answer was being saved could ask that card again.
- An answer from the server that broke off, or the login page of a public Wi-Fi, could leave a
  screen loading forever or undo disabled. Requests also end after 30 seconds now.
- After an update of the app, Tags, Statistics, Settings and Account could not be opened without "Try again".
  The app now reloads itself when that happens, except during a review.
- An app left open overnight still showed yesterday's session or "nothing is due". It loads
  again after half an hour away.
- Signing out without a connection looked successful although you were still signed in.
- Messages say "No connection" or "Signed out" with a sign-in button instead of "Error 503" or
  "Error 401", once instead of several times.
- A tag named like a date, such as 24/12/2026, was turned into a date and shown wrongly.

### Access and unusual input

No way was found to read or change data of another user. Names with HTML are shown as text.

- Requests without a login were partly answered with details of the expected input. They now
  always get 401.
- Users could mark their own entry as one of the source dictionary, or add parts to an existing entry,
  by sending requests by hand.
- Searching for very long texts or a NUL character caused a server error, and `%` and `_` in a search for
  Hanzi or tags matched anything.
- Tags without a visible name, with a name of more than 100 characters or an invalid color are refused.
- Requests larger than 1 MB are refused; until now the limit was 128 MB, even without a login.

A test tries every endpoint without a login and as another user. It also fails for new
endpoints that are not protected.

### Words, tags, the library and Safari

- With a Chinese keyboard in Safari, choosing the Hanzi emptied the search field for a moment. This
  cleared the results, added a step for going back and loaded the whole library each time.
- A tag was shown as added or removed although saving it had failed.
- Enter in the tag field did nothing while tags were being searched. It now takes the tag with
  that name, or creates it.
- On a narrow phone, the field for renaming a tag was only 31 px wide. It now has its own line.
- Long tag names pushed buttons off the Tags screen and stretched the filter panel. A long AI sentence
  pushed the buttons off its card.
- If "Delete filtered" failed for one tag, the deleted ones stayed in the list. When tags could not be
  loaded, the list looked empty. Adding a tag that is already in the list now says so.
- The library kept yesterday's day headings when the app stayed open. It loads again after
  midnight or half an hour away.
- The number on "Review these" did not change after a reset, a removal or a change of skills.
- Leaving the library while it was loading could cause a warning and further requests.

Paging was tried with 1,456 words: all of them appear, each once. All 114,758 dictionary entries
can be added without creating duplicates.

### Answers that count exactly once, and deleting without leftovers

- An answer was saved, but its confirmation got lost. If it was then undone, or the word was
  reset, on another phone, the first phone sent it again and it counted after all. The server now
  refuses answers given before the last undo or reset (migration `overconfident_magneto`, one
  new empty column).
- Answers that could not be sent were thrown away if another user signed in on the same phone. They
  now wait up to 30 days for their own user.
- Deleting an account through the login service, which the app has no button for, left retired
  dictionary entries behind that only this user had. The CLI command was right.

Two new tests repeat random steps: two phones with a bad connection, and deletions in any order. To
remove the first fix, revert the commit and generate a migration that drops the column.

The update of an existing database was tried with a copy of the app from before the night: 3 users, 483 cards
and 5,492 answers. All rows were unchanged after the migrations. Statistics, reviews and
undo of new answers work with them; answers from before the update cannot be undone. `seed phrases --update`
then changed only the ranks and added one missing word. AI entries, corrections, retired entries and
cards stayed as they were. It took up to 50 seconds.

### Last check of the night

- English plurals find the singular: "shoes" 鞋, "books" 书. "news" still finds 消息 and 新闻 first. This also
  applies to the search in the library. "glasses" finds glass, not 眼镜, whose entry says "eyeglasses". With
  five plurals added, 116 of 125 typical searches have the expected word first.
- The import reads the pinyin and meaning of lists separated by slashes, such as `好/hao3/good`. Until
  now it found the word, but asked which reading was meant.
- The statistics and milestones were calculated a second time in another way, for the test account with
  1,768 answers. All numbers were the same. The order of its suggested words follows the rules.
- All tests run in about 6 instead of 14 seconds.
- Words that end in r, such as 这儿, showed "zhèr5" instead of "zhèr". The import could not read this pinyin
  from an export of the app.
- The optimized app was played on its real server, also as an update of an installed old version, and before and after
  the new frequency numbers: adding with a tag, reviews to the end, practice, filter, note, reset, removal, no
  connection and a restart of the server. No answer was lost. Known and left as it was before the night: a message
  such as "No connection" or "Added to Library" covers the main button of a review for about five seconds.

### Empty and failed screens, screen readers and small buttons

Tried in Edge, not with VoiceOver on an iPhone.

- **Another user on the same phone** saw the first user's search results, reader text, tone results, recent
  searches and library filter. They are now deleted when a different user signs in. The same user keeps
  them. The first sign-in after this update deletes nothing, because the app does not know who used the phone
  before. The AI key stays for everyone who uses the phone.
- AI answers did not show that a word is already in the library.
- "I know it" in the reader, or adding words there or in an import, was shown as undone if the app was still
  loading the text again.
- After a tap on a character without a connection, its card stayed empty until the app was restarted.
- Tags, the search, an AI search without a key and "nothing scheduled" now say what is wrong and offer the
  next step. After deleting tags found by a search, the list looked empty; it now offers all tags.
- Buttons have at least 44 px, such as "Edit tags" (28 px before), sound, copy, and those in dialogs. Cards in the
  library are about 10 px higher because of it.
- The focus follows to the next card, the end of a session, the next tone question and its answer, and goes back to
  the word when the details in the reader close. The answer of a card is announced.
- Edit and delete buttons say which tag they belong to. Main screens have a heading.
- Red text and the labels of the bottom bar were too dark. The microphone no longer shakes with reduced motion.

Main files: `src/lib/auth/user-change.ts`, `src/lib/focus.ts`. New data on the device that belongs to a user must be
registered with `onOtherUser`.
