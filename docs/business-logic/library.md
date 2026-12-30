# Library and tags

Adding a phrase to the library finds or creates its shared dictionary entry,
then creates or reuses the user's flashcard. The Add button opens a popup with the tag
selection; adding without tags needs no further choice. "Only save, no review" adds the word [excluded from review](#excluded-from-review). Existing user tags may be attached;
the picker can also create tags. The popup can switch to lists, for the same choice. Tags have a name of up to 100 characters, color and optional emoji,
and can be assigned to or removed from cards. Deleting a tag removes its card
associations. "New tag" on the Tags screen opens a dialog for name, color and emoji, which also changes a tag. The search there finds tags at once, and a
selection stays while searching. The list icon on the Tags screen deletes several tags at once, or merges them: one of them stays as it is, and the words of the others
get it. The last deletion or merge can be undone until the
screen is left; the tags return to their cards. The tag picker can undo the last removal from a word.

A tap on a tag, on the Tags screen or on a library card, shows its words in the library. This replaces the search and filter there. "Review … due" then
asks only these words. [Practice](review.md#practice) asks those of any filter or search, in the order of the library. "Learn new" [introduces](review.md#getting-to-know-a-new-word) those of any filter or search that were
never reviewed, five at a time.

The library comes back as it was left, at the same card and with as many cards loaded, after a visit to another screen. It shows what it had at once and loads it
again, as other screens may have changed it. Another filter, search or order starts at the top, as does the app after it was closed.

## Compact view

Words are short rows with the meaning, the weakest answer of each skill, and the tags. A tap opens the whole card in its place. Any number of
cards can be open; the arrow in the last line of a card closes it. Open cards stay open while the user looks at another screen, until the app
is closed. The icon with three rows, next to the filters, switches to whole cards and back, at the same word, and closes all. The device keeps this choice.

## Selecting many words

The list icon next to the filters, or "Select" in the menu of a card, turns all cards into short rows. A tap selects a word; "All" selects every word that fits the search and filter, also those not loaded yet. The
selection stays while the user searches, filters or switches to the scheduled view, and says how many of its words are not shown. It ends with X, after a
removal, or when the library is left. The buttons at the bottom take the place of the footer:

- **Tags** and **Lists** show for each whether all, some or none of the words have it. A tap adds it to all, or removes it if all have it. Both can create
  new ones. The last change can be undone until the sheet is closed; words put back into a list are then at its end.
- **Tag with AI** as [below](#tags-by-ai), for these words, also if they have tags.
- **Review** sets the same skills for all, or excludes them from review.
- **More** exports them for Anki. Below a divider, it [resets or removes](#reset-and-remove) them.

## Tags by AI

- **One word.** "Suggest tags" in the tag picker of a card or when adding a word shows up to three tags. A tap adds one;
  a new tag is created only then. "Tag with AI" in the menu of a card opens the same and asks at once. The X next to a new tag rejects it. The picker for several new words does not have this.
- **Many words.** "Tag with AI" is among the buttons for [selected words](#selecting-many-words) and, with the filter "Untagged", above the words, where it takes
  those shown. With tags chosen under "Only these tags", which can be typed too, AI looks only for words
  that fit them, also among tagged words.
- **Progress.** 40 words are asked about at a time. Closing the dialog does not stop it; a button above the words leads back. After
  "Stop" or an error, the answers so far stay and "Continue" asks about the rest. Closing the app loses them.
- **Review.** Each tag folds out to its words. Tags and single words can be turned off; the rest is saved in one step. Tags that a
  word has already are not shown, and no tag is ever removed.
- **New tags** get the least used color and an emoji by AI. In bulk, those with fewer than three words are dropped and the five
  largest stay. Those turned off or discarded are not proposed again until the app is restarted.

Each library card looks like a search result, with one line below it that shows how well
the word is known: for Read, Speak and Listen, a small bar under each answer (M meaning, à
pinyin, 大 Hanzi). The bar follows FSRS stability,
the days until the chance to remember drops to 90%: Shaky below 7 days, Familiar below 30,
Solid below 120, then Strong. Each Good given on time therefore adds about one level, and a
forgotten answer falls back. The same line shows in small print when the word was added. A tap on the bars shows each direction's due date and
statistics, the date added with its year, and a switch for each skill.

## Lists

The Lists screen, in the More menu, shows the user's lists with their sections, the number of words and how many of
them are in the library. Lists and sections are created, renamed, moved and, after a confirmation, deleted there, all in the menu of a list. "Add words"
opens the import, which puts the words directly into that list or section. A list with more than five sections shows only the first
one that still has words to add, until it is unfolded.

"Ready-made lists" below them offers HSK 1 to 4, as in the syllabus of November 2025. A tap creates the list, with sections of 25 words, the most
frequent first, and opens it. Nothing is added to the library. A level is not offered while the user has a list with its name.

"Ask AI" at the top suggests words for a situation, described in up to 200 characters. The answer has about 20 words in the same tabs as an
import, but none is chosen in advance. "More words" at the end adds others, up to 100. Words with the robot icon are not in the dictionary or
were written by AI before; missing ones are saved as entries for everyone when they are added, marked as known or kept. "Keep as list" keeps all
words, with a name from AI that can be changed. The suggestion stays until the app is closed or the next one arrives.

### Missions

"Mission" above these words asks AI for three goals in the situation, each with a person to talk to. "Other goals" replaces them. If the browser has speech
recognition, the user chooses typing or microphone first; the device remembers it. A tap on a goal has the mission written:

- **Example dialogue** of up to ten lines. Words open their entry, lines can be heard, and "Translation" shows the English. A line that is unusable ends it; with
  fewer than four, the user sees an error.
- **Role-play.** The partner begins. The user answers up to six times, with up to 100 characters. "Hint" shows in English what to say next, "Words" the first 40 words for the situation.
  The talk ends after the sixth answer or when AI finds that the goal is reached. "Finish" ends it after any answer.
- **Microphone.** It stops after the first thing it understood, or after 20 seconds, and adds the text to the field. If the browser refuses it, this mission goes on with typing.
- **Errors.** An answer is saved before AI is asked. "Try again" asks only for the reply, also after a restart.
- **Corrections,** up to three, only of what the user really said, and not of punctuation alone. For spoken answers, the app leaves out a correction that sounds the same without tones, and
  lacking words that the user said.
- **Lacking words,** up to five, each with a plus. Those that the dictionary lacks become shared entries only when they are added. Words that the user has get a check mark.
- **Your last missions,** below the situation and the goals, has the last five of this device. "Play again" starts a new role-play with the same dialogue.

A mission takes up to nine requests: goals, dialogue, one for each answer, and the corrections. Each sends only the situation, the goal, a rough level, up to 150 known words, the words
for the situation and the talk so far.

A tap on the name of a list chooses one of its sections, or all together. Below are its words in tabs:

- **All**, in the order of the list, with a dot for how well each is known. A tap opens the entry; words can be removed. "Select several words" in the menu at the top
  selects several, to remove them or to move them to the end of any list or section. A word that is there already is not doubled.
- **New**, those not in the library. Nothing is chosen in advance; "Next 10" chooses the first ten. They are added as after an import.
- **To choose**, words with several readings. The choice is saved in the list.
- **Not found**, words that the dictionary lacks. One button asks AI for all of them, five at a time, with progress and a
  stop button. It goes on if the user leaves the screen. Answers about other words are dropped. The entries are saved for
  everyone, but not added to the library. After an error, what was found stays, and an answer that could not be saved is not asked for again.
- **You have**, those in the library or marked as known.

"Review … due", next to the name, starts a session with the due words. The menu at the top opens the library with the list as filter
and changes the list.

A word of a list means an entry with the same Hanzi, and the same pinyin unless its reading is still open; then
it means all readings. Library cards show the lists of their word, and a tap changes them. A user can have
200 lists and sections together, with 20,000 words. Names are unique within a user's lists, and within a list's sections.

## Import and export

Settings, "Your words", imports a list of words, pasted or from a text file, also from Anki. Each word is looked up in the
dictionary, in simplified or traditional characters, and shown as new, already there (in the library or marked as known), not
found, or with several readings to choose from. Pinyin or meaning in the list decides between readings where possible.
New words are chosen in advance and are added like those from a text, with tags and the skills for new words. Nothing is
created for words that are not in the dictionary. Up to 2,000 words can be imported at once.

"Keep as list" saves all of them, also those not in the dictionary, in a new [list](#lists) or one that exists. In the text, a line
such as "# Lesson 1" begins a section.

The same place exports all words as a text file for Anki. In the library, "More" exports only the [selected words](#selecting-many-words).
On phones, files are handed to the share sheet; elsewhere they are downloaded.

"Save a backup" writes a ZIP file with readable JSON: words with notes, tags, schedules and all answers, lists, texts with their
explanations, skipped suggestions, sentences by AI for grammar, and the character, part, tone and grammar training with the mix-ups. Settings, the AI key and shared AI
answers are not in it.

"Load a backup" takes such a file, also one of an earlier version of the app, shows how many words and texts it has, and adds it by the
[rules for backups](../concepts.md#backups). Afterwards it says what was added, what was damaged and which texts and lists had no room. If the
connection breaks off, what was loaded stays, and loading again continues. Answers from a backup cannot be undone.

## Notes

Each card can have a note of the user's own, for example a memory aid: plain text with line breaks,
up to 500 characters, visible to this user only. The library shows it on the card and a review
shows it with the answer, never with the prompt. It takes one line; a tap shows
all of it, with a button to change it. For a card
without one, the "More actions" menu in the library has "Add a note"; in a review, only a word forgotten at least twice
offers it. An empty text removes the note.

"Suggest a memory aid" in the form asks DeepSeek for one sentence and adds it to the text as a line that starts
with 🤖, shown as the robot icon on cards. "Suggest another" replaces only that line; without the 🤖 it counts
as the user's own and stays. Nothing is kept until the note is saved. If the form is closed before the answer
arrives, the next tap uses that answer, as long as the app stays open. Sent are the word with its meanings, for each
character a word from which the user knows it or else its parts, a rough level from the number of
known characters (from 150 intermediate, from 800 advanced) and the last suggestion, but never the note.

If saving fails, the form keeps the text. The server refuses to replace a note that was changed
on another device since it was loaded; the form then shows that version and lets the user choose.

## Skills that are turned off

Read, Speak and Listen can be turned off for each word. The line on the
card then shows only the crossed-out icon of that skill. A skill that is off is left out of
reviews, practice, due counts, the scheduled view and the skill filter. Its schedule and history
are kept and continue when it is turned on again; by then it is often due. The server refuses an
answer for a skill that was turned off on another device, and the session moves on. An answer
given before can still be undone, which leaves the skill off.

- **Without Read,** Speak and Listen are not locked. A word never reviewed starts with
  them at once.
- **A skill never reviewed** that comes up because of a change starts one day after the last
  review of the word, because that review has just shown its answers. This also applies to
  Speak and Listen when Read is turned off before it is learned.
- **Turning Read on again** before it was learned locks Speak and Listen, unless they were
  reviewed before.
- **Reset** and adding the word again keep the choice.

"Skills for new words" in the settings decides what a word starts with when it is added; it
does not change existing words. To change many at once, [select them](#selecting-many-words) and tap "Review".

## Excluded from review

A word with all three skills off is excluded: it stays in the library with its tags and note, but never
comes up. Its card says "Excluded" instead of showing the bars. A word can be excluded

- in the card's "More actions" menu, or in the details behind the bars;
- for many words, by [selecting them](#selecting-many-words), then "Review";
- in a review, below the answer, but not in practice. The word leaves the session without a rating, and "Undo
  last answer" brings it back with the skills it had;
- when it is added, with "Only save, no review". A word already in the library keeps its choice.

After excluding a single word in the menu or in a review, a message offers "Undo" for a few seconds, which turns on the
skills it had. In a review the word also returns to the screen, unless the user has gone on: then it waits for another session.

The first two also include words again, with the "Skills for new words" of the settings. The
switches in the details turn on single skills instead. If there are excluded words, the row of filters
in the library shows their number, and a tap lists them.

An excluded word keeps its level, that of its weakest reviewed answer, in the statistics, milestones, characters
and reader. One that was never reviewed is in no level.

## Reset and remove

Both are behind "Reset or remove" at the end of the card's "More actions" menu, which then shows only these two, and for [selected words](#selecting-many-words) in "More". The
confirmation for many words names the first five, how many are not shown, and how many have progress or notes to lose. Reset is disabled if no word was ever reviewed. After a confirmation, Reset makes all directions new
and due now and deletes the review history; tags and the note stay. Remove, also
after a confirmation, deletes the card with its schedules, history, note and tag
assignments. The phrase stays in the dictionary, unless it was retired and nothing
else uses it, and can be added again.

Dictionary and AI search highlight phrases that are already in the user's library and shows a
check mark instead of their Add button, also right after adding. The
parts of a phrase show this only for words added since the search; adding one again
reuses the existing flashcard.

## Search and filters

The library switches between all cards and a scheduled view, and a text search covers the
chosen one. It looks in the entries and in the user's notes. The scheduled view has the cards with an active direction due within seven days,
in the order of their next review, under a heading for each day; what is already due,
new words included, comes first as "Due now".
Both load 500 cards at a time, more while scrolling, and show the total: in the search field, with a filter or search at its end. A row above the words appears only for actions, such as "Practice". A review
session loads all due cards.

Both views can be filtered, together with the text search. One row below the search
has everything for this. On phones, one filter is shown as a chip that a tap removes; several share a chip with their number and
names, which opens the panel, and an X beside it clears all. They take the place of "Tag" and "List", which are in the panel too. Wide screens
show all of it, with a chip for each filter. An order other than the default colors the filter icon. "Tag" opens the tag picker, with a search, to
add tags. With several, "Any of" in front of them switches to "All of": words with any or with
all of the tags. "List" does the same for lists, always with any of them. The filter icon opens a panel with everything, tags and lists included. All conditions
that are set must be met:

- **How well known:** the levels of the bars on the card. A word counts as its weakest
  answer that was reviewed; it is New if none was.
- **Skill:** words in which Read, Speak or Listen is turned on and no longer locked. The
  other conditions and the order then look at this skill only. In the scheduled view, the
  skill itself must be due within the seven days, and the words are grouped by its date.
- **HSK level:** one or more, where 7 to 9 are one. A level finds the words that the syllabus has in it. The chip "≈", which needs a chosen level, adds the
  words whose level is only [estimated](dictionary.md#levels-and-meanings). Entries that AI wrote have no level, unless the syllabus has the word.
- **Often forgotten:** one answer was forgotten at least twice, as counted on the card.
- **Not reviewed:** "Excluded" words, or those with "Some skills off". "Excluded" and a skill cannot be combined, and
  the scheduled view does not offer it.
- **AI entries** and **untagged** words.

All cards can be ordered by date added (the default), next review, least known, longest not seen, most
forgotten or pinyin. The server filters and sorts the whole library, so totals and pages are
those of the filtered words. A card that no longer fits after a change stays until the next
load. View, text and filter are kept until the app is closed, the order also after that.
