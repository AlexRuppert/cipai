# Business logic

This is a high-level description of the behavior currently implemented, not a
specification of future features. See [concepts](concepts.md) for terms and
intended behavior, the [roadmap](roadmap.md) for known gaps, and
[architecture](architecture.md) for the code and data model.

## Accounts and ownership

- Users sign in with a username and password. Public email sign-up is disabled;
  accounts are provisioned through the CLI. A login ends after 30 days without using the
  app. Requests then show "Signed out" with a button to sign in.
- When a different user signs in on the same device, the search results, reader text and drafts, the
  copy of the training results, rounds of mixed practice, recent searches and library filter of the one before are deleted from it. Answers that were
  to reviews that were not sent yet and the AI key stay. Training results are sent before signing out; if the login had ended before that, those not sent yet are lost.
- Dictionary entries are shared. Flashcards, tags and lists belong to a user. A user
  can have only one flashcard for a given phrase, and tag names are unique per
  user.
- Entries added through the app are always marked as AI entries, and adding one that
  exists does not change it.

## Dictionary

The dictionary holds characters and words/phrases with Hanzi, pinyin and
definitions. Entries may also have examples, measure words and ordered
segments; character data includes decomposition information. A phrase's
identity key combines normalized Hanzi and normalized pinyin.

Tapping a character opens its card. Below the meanings, it lists up to six of the user's
words with the character, the best known first, and three others that one tap adds. These are chosen by HSK level and frequency together,
where a word must be three times as frequent to come before one of the level below, and are listed with the lowest level first. Words marked as known count as the user's. Only
words with the same reading are listed; the neutral tone fits every other. A tap on a word opens
its entry on top, so a review is not left.

Dictionary search looks for Hanzi, pinyin (including toneless forms), or
definition text. Pinyin is searched in its [stored form](concepts.md#pinyin). It returns up to 50 results. Their
order weighs how well a word fits against how often it is used: an exact match
comes before a word that starts with or contains the text, a first meaning before a later
one, and a frequent word before a rare one. Hanzi typed exactly always come first. A text that is both
pinyin and English, such as "he", finds both. An English plural also finds the singular, after
the plural itself.

The dictionary is searched while typing, after a pause of a quarter of a second, from two letters or
one Hanzi on. AI is only asked on submitting. Results stay in memory for five minutes, or until
a word is added to or removed from the library.

The number with # on an entry is the place of the word by how often films and books use it. The local dictionary is populated from generated seed files, not
automatically downloaded at search time.

Every user can correct the meanings, example and measure word of an AI entry with the pencil on
its card, also when its answer is shown in a review. Everyone sees the correction, and the form says so. If two
people change the same field, the second one sees the other version and chooses; changes of
different fields are both kept. Original and custom entries are refused. The owner can
correct any entry and delete AI or custom ones with the
[`entries` commands](development.md#correcting-and-deleting-entries). A correction protects the
entry from seeding. Deleting an AI or custom entry removes it, or
retires it while a flashcard or longer phrase uses it: dictionary search hides
it, and existing cards keep working. Adding it again, by its Hanzi and pinyin or
to a library, restores it. It is removed when nothing uses it anymore. Original
entries cannot be deleted. Seeding with `--update` replaces the definitions of
original entries only, unless they were corrected, and the frequency rank of all original entries.

AI search is a separate mode, not a fallback for dictionary search. It sends
the query from the browser to DeepSeek and maps the generated response into
dictionary-shaped entries. Entries without usable Hanzi, pinyin or definitions
are dropped, and an unusable response shows an error. AI output can be
inaccurate. An AI entry is saved
to the shared dictionary when it is added to a library if its key does not
already exist. Saved AI entries keep the source `LLM`, and
every card of an AI entry carries a robot icon.

The search keeps its text, mode and results while the user is on another screen, until the app is closed. An answer of AI
also arrives after leaving, and coming back never asks AI again. A link from another screen searches the dictionary.

Switching between dictionary and AI repeats the search with the current text. A
dictionary search without results offers to ask AI. The empty search screen lists the
last 10 searches that found something, stored on the device only. A search made by typing counts
once the user leaves the field or submits it. Below them are the suggested words.

### Explaining and comparing words

"Explain" on a card in search, library, reader and word popups asks DeepSeek when and how the word is
used, including a typical mistake, and for up to two similar words. The explanation is saved with the
entry and seen by everyone. The card shows how the word is used without a tap; the line folds out to the
similar words, and starts open for a new explanation. A similar word opens its card and can be
added, if the dictionary has it. Everyone can ask again, which replaces the explanation, or delete it. Review cards do not offer it.

If the entry has no example or no measure word, the answer may add them to the entry. What is already there is
never replaced, and deleting the explanation keeps the additions. The entry then counts as an AI entry:

- it has the robot icon, and every user can correct it, including its meanings;
- the library filter "AI entries" includes it;
- seeding with `--update` no longer changes its meanings or rank;
- the owner can delete it, and seeding brings the original back;
- it stays in the suggested words, character training and tone training, unlike entries that AI wrote.

The unfolded example of an entry has its own "Explain" next to the translation. The answer is that of a
[sentence in the reader](#explaining-a-sentence), but saved with the entry and seen by everyone, who can ask again or
delete it. It does not make the entry an AI entry. After a correction of the example it is no longer shown. Its words open their card
if the dictionary has them; without pinyin from AI, this is the most frequent reading.

An answer of AI search that is not in the dictionary yet can be explained too, but the explanation
is kept only while the app is open.

Two to four words can be compared: with the compare icon in the last line of cards in search and library, where the
selection stays when searching again, or with the same icon next to a similar word in an explanation or
above the similar words in [practice](#practice). The sheet
gives the deciding difference in one line, and for each word when to use it and an example. The example is
added to the entry if it has none, with the same effects as above. Comparisons themselves are not
saved. While the app is open, the same words in any order are not asked again, except with "Ask again".

An answer that is still loading goes on when its card or sheet is left. Without a key, a tap explains that one
is needed and leads to the settings.

### Memory aids for characters

"Memory aid" in the last line of a character's card asks DeepSeek for one sentence made from the character's parts, such as
亻 and 木 for 休, with a hint if a part gives the sound. It is saved with this reading of the character and seen by everyone, with the
robot icon. The line folds out to "Suggest another", which replaces it for everyone, and "Delete memory aid". Sent are the
character, its pinyin and meanings, its parts with theirs, and the memory aid to be replaced; nothing about the user.

The button is missing if the dictionary knows fewer than two parts that are more than a stroke, as for 人 or 日. Seeding never
changes memory aids, also with `--update`. Another user may see a change up to five minutes later, because devices keep
characters that long. Memory aids for words are different: they are private, see [notes](#notes).

### Word families

"Word family" next to "Your words with 电" in a character's card asks DeepSeek for the core meaning of the character and two to
four words that show it, each with its literal sense, such as "electric brain" for 电脑. The core meaning is one line that folds out to the
words, and is open for a new answer. A tap on a word opens its entry, and one tap adds it; a word that the dictionary lacks is only shown.

The answer is saved with this reading of the character and seen by everyone, who can also ask again or delete it. Only the character, its pinyin
and meanings are sent. Words in which the character is missing or has another reading are dropped; with fewer than two left, an
error is shown and nothing is saved. The button is missing if the card lists fewer than two words. Seeding and the delay for
other users are as for memory aids.

### Suggested words

"New words for you" is on the empty search screen and at the end of a session when nothing is due. It
shows three words, one after a session, more on request, and can be folded away, which the device remembers.

- **Choice.** Frequent words of the source dictionary, up to rank 30,000 and four Hanzi, that are not in the library
  and not marked as known. All characters, or all but one, are known in the same reading. The 1,500 most frequent words are
  suggested without that, but later. A character counts as known if a word with it was reviewed at least
  once or marked as known.
- **Order.** By frequency. A word with a new character comes after others that are up to 3 times rarer,
  a single character known from a word up to 4 times, and a word without known characters up to 40 times.
- **Left out.** Insults and sexual words, names (common ones such as countries stay), references to other entries,
  words that are only grammar, and single characters after rank 1,000. This goes by the wording of the entry.
- **Answers.** "Add" uses the skills for new words, "I know it" adds the word [as known](#words-the-user-knows-already), and "Not now"
  hides the word for 30 days. The last two can be undone until the next answer.
- **Empty library.** Instead, the 40 most frequent words are a list to choose several from, as in the reader.

## Reading a text

"Reader" in the footer splits a Chinese text into words of the dictionary. A search with six or more
Hanzi, or one with two or more that finds nothing, offers "Read this text".

- **Start.** The reader starts with "My texts" each time the app starts. Coming back from another screen
  shows the text that was left open, or the list if the user had returned to it. What was typed for a new text, or as
  the topic of a text by AI, is still in the form until it is used or cancelled, or the app is closed.
- **My texts.** Up to 500 texts are saved in the account, changed and deleted, also several at once with "Select".
  A new text is saved by itself; one from the search only with "Save this text". Without room, a text can
  still be read. A text can have a title, which is not part of what is read; without
  one, the list shows the start of the first line, at most 20 characters. How far each was read and the chosen readings stay on the device.
  A text that is not saved is the first in the list, until another one is opened.
- **In the list,** each text shows the share of known words, a rough HSK level and the date it was added, or
  last changed if it is from before that date was stored. The level is that of HSK 3.0 whose number of most
  frequent words covers 80% of the running words. It is not shown below 20 words of known frequency. The
  dictionary's own HSK numbers are not used, because they cover nearly every entry and are unreliable.
  A text is split into words when it is saved or changed, and its words, pinyin and level are stored. Only
  what the user knows of them is looked up each time. Opening a text also updates what is stored, so that
  entries added to the dictionary since then count in the list too.
- **Search and filter.** The list is searched by title, by Hanzi or by pinyin, in every spelling that the dictionary
  search accepts. Pinyin starts with a whole syllable and is not found across punctuation; an unsaved text is
  only searched as it is written. Filters are who wrote a text (the user or AI), finished or not, the HSK level, the known share and the days
  on which texts were added. The order is the newest, the most known or the lowest level first. All of this is kept until the
  app is closed; a new text clears search and filters.
- **Finished.** A button below a saved text marks it as finished, or takes that back. The list shows it.
- **Display.** Characters have the colors of their tones, with pinyin below all, only the unknown or no words.
  New words have a dark blue background with a dashed line, words being learned or not reviewed yet a dark
  amber one with a solid line, and known words nothing. "Tones" and "Levels" in the row above the text turn
  the colors and these marks off.
- **Sound.** A tapped word is read aloud, unless "Sound" in the same row is off.
- **Known with another reading.** In a word that is not known, a violet dot marks each character that the user
  [knows](#characters) with another reading only. "Levels" turns it off too. The details of the word say it in a sentence, such as
  "You know 行 as háng, from 银行. Here it is xíng." The neutral tone does not count as another reading.

- **Splitting.** The server takes the split with the most frequent words, without AI. Traditional
  characters find the simplified entry. AI entries with more than four Hanzi are left out, because
  a sentence is not a word. A family name followed by rare characters counts as a name.
- **Readings.** The usual one is shown, with a few rules for common cases, such as 得 after "I".
  Another one can be chosen; it then applies to this word in the whole text.
- **Status.** Known means that Read is at least Familiar, or that the user said "I know it".
  Learning means any other word in the library. If Read is off for a word, its other skills decide.
- **Share.** "You know 78% of this text" counts each word as often as it occurs. Names, numbers and
  text in other scripts do not count.
- **New words** are listed by how frequent they are and how often they occur in the text. Several can
  be added at once, with tags and the skills for new words; nothing is chosen in advance.
- **Length.** The first 5,000 characters are read and saved, up to the end of a sentence. The app says so.

### Explaining a sentence

The details of a tapped word start with the sentence around it, to hear it or to have it explained by DeepSeek. Only the sentence is sent, with the patterns of the grammar points that it could contain. The easiest and obvious ones, such as 吗 or 因为, are left out.

- **Answer.** A translation, and the sentence in parts such as 放在桌子上, each with its meaning here below it. Then, only if there is
  something worth knowing, up to two grammar patterns and up to three idioms or figurative words. A simple sentence has none.
  The words in the parts have pinyin from the dictionary, not from AI, and open their card. It is open where it was asked for. Other words of the sentence show it folded to the translation.
  Its words open their card if the text has them as an entry, and a grammar pattern opens its [grammar point](#grammar) if AI named one that has a text.
  Explanations from before 2026-12-28 have no parts until they are asked for again.
- **Keeping.** It is saved with the text, for this user only, and can be deleted or asked for again. An edit that
  changes the sentence deletes it, as does deleting the text or replacing the text of the day. For a text that is not saved, it is kept
  until the app is closed, and saved if the text is saved before that.
- **Limit.** More than 300 characters without the end of a sentence cannot be explained.

### Texts written by AI

"Write" in the list of texts asks DeepSeek for a text made from the user's words. It is saved like any other text and has
the robot icon in the list and above the text, also after the user changed it.

- **Choices.** Kind (story, dialogue, message, facts), about 80, 150 or 300 characters, up to 10 words being learned, up to 6 new
  words, up to three [grammar points](#grammar), and an optional topic. The defaults are a story of 150 characters with 5 and 2 words and no grammar.
  The last choices are stored with the account, except the topic and the grammar.
- **Grammar.** Up to four points in learning can be tapped directly; "More" opens all, with a search. "Write a text" at the examples of a
  grammar point opens the same form in the reader with this point chosen.
- **Words being learned** come from the least known, those forgotten at least twice, those reviewed within 12 hours before the last
  answer, or those with any of the chosen tags. They are drawn from three times as many, so that texts differ. Words excluded from review
  are left out. If none fits, the app says so before asking AI.
- **What is sent.** The choices, the topic, the patterns of the grammar points, up to 150 random known words, the chosen words with pinyin and meaning, a rough level
  and up to ten [suggested words](#suggested-words) as hints for new ones. The form says so.
- **Result.** The numbers are wishes: AI may use other words, or some only once. The app does not check them against the wishes or ask again; the text shows
  what is known, being learned and new, as every text does.
- **Conditions.** The user needs a key, 30 known words and room for another text. This is checked before anything is paid for.
- **Waiting.** The user can go on. The text opens by itself only if the form is still open; otherwise it is in the list, and on other
  screens a message says so. A text that could not be saved can be saved again until the app is closed.
- **Text of the day.** The first entry of the list writes one with the last choices and any topic. If no word fits the choice of words, it takes the least
  known. It does not count toward the 500. From the next day on, another one can be written, which replaces it. "Keep" makes it a normal text.

### Words the user knows already

"I know it" in the reader, the suggestions and an import adds the word to the library as if its first review had
just been answered with Good. With the usual skills, that is Read; Speak and Listen follow the next day. The word counts as
known at once, although its bars still say Shaky, until an answer is rated Again or the word is reset or removed.
A word that is in the library already keeps its schedule.

Tapping "I know it" again in the reader, or "Undo" in the suggestions, takes it back. That also removes the card, unless
it was reviewed or got a note or tag since.

## Library and tags

Adding a phrase to the library finds or creates its shared dictionary entry,
then creates or reuses the user's flashcard. The Add button opens a popup with the tag
selection; adding without tags needs no further choice. "Only save, no review" adds the word [excluded from review](#excluded-from-review). Existing user tags may be attached;
the picker can also create tags. The popup can switch to lists, for the same choice. Tags have a name of up to 100 characters, color and optional emoji,
and can be assigned to or removed from cards. Deleting a tag removes its card
associations. "Select" on the Tags screen deletes several tags at once, or merges them: one of them stays as it is, and the words of the others
get it. The last deletion or merge can be undone until the
screen is left; the tags return to their cards. The tag picker can undo the last removal from a word.

A tap on a tag, on the Tags screen or on a library card, shows its words in the library. This replaces the search and filter there. "Review these" and
[Practice](#practice) then ask only these words.

The library comes back as it was left, at the same card and with as many cards loaded, after a visit to another screen. It shows what it had at once and loads it
again, as other screens may have changed it. Another filter, search or order starts at the top, as does the app after it was closed.

### Selecting many words

"Select", next to "Filter" in the library or in the menu of a card, turns the cards into short rows with the meaning, the weakest answer of
each skill, and the tags. A tap selects a word; "All" selects every word that fits the search and filter, also those not loaded yet. The
selection stays while the user searches, filters or switches to the scheduled view, and says how many of its words are not shown. It ends with X, after a
removal, or when the library is left. The buttons at the bottom take the place of the footer:

- **Tags** and **Lists** show for each whether all, some or none of the words have it. A tap adds it to all, or removes it if all have it. Both can create
  new ones. The last change can be undone until the sheet is closed; words put back into a list are then at its end.
- **Tag with AI** as [below](#tags-by-ai), for these words, also if they have tags.
- **Review** sets the same skills for all, or excludes them from review.
- **More** exports them for Anki. Below a divider, it [resets or removes](#reset-and-remove) them.

### Tags by AI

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

### Lists

The Lists screen, in the More menu, shows the user's lists with their sections, the number of words and how many of
them are in the library. Lists and sections are created, renamed, moved and, after a confirmation, deleted there. "Add words"
opens the import, which puts the words directly into that list or section.

A list shows its sections at the top, one of them or all together, and then its words in tabs:

- **All**, in the order of the list, with a dot for how well each is known. A tap opens the entry; words can be removed. The icon "Select" next to the tabs
  selects several, to remove them or to move them to the end of any list or section. A word that is there already is not doubled.
- **New**, those not in the library. Nothing is chosen in advance; "Next 10" chooses the first ten. They are added as after an import.
- **To choose**, words with several readings. The choice is saved in the list.
- **Not found**, words that the dictionary lacks. One button asks AI for all of them, five at a time, with progress and a
  stop button. It goes on if the user leaves the screen. Answers about other words are dropped. The entries are saved for
  everyone, but not added to the library. After an error, what was found stays, and an answer that could not be saved is not asked for again.
- **You have**, those in the library or marked as known.

"Review these" starts a session with the due words, and an icon opens the library with the list as filter.

A word of a list means an entry with the same Hanzi, and the same pinyin unless its reading is still open; then
it means all readings. Library cards show the lists of their word, and a tap changes them. A user can have
200 lists and sections together, with 20,000 words. Names are unique within a user's lists, and within a list's sections.

### Import and export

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
explanations, skipped suggestions, sentences by AI for grammar, and the character, tone and grammar training. Settings, the AI key and shared AI
answers are not in it.

"Load a backup" takes such a file, also one of an earlier version of the app, shows how many words and texts it has, and adds it by the
[rules for backups](concepts.md#backups). Afterwards it says what was added, what was damaged and which texts and lists had no room. If the
connection breaks off, what was loaded stays, and loading again continues. Answers from a backup cannot be undone.

### Notes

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

### Skills that are turned off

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

### Excluded from review

A word with all three skills off is excluded: it stays in the library with its tags and note, but never
comes up. Its card says "Excluded" instead of showing the bars. A word can be excluded

- in the card's "More actions" menu, or in the details behind the bars;
- for many words, by [selecting them](#selecting-many-words), then "Review";
- in a review, below the answer, but not in practice. The word leaves the session without a rating, and "Undo
  last answer" brings it back with the skills it had;
- when it is added, with "Only save, no review". A word already in the library keeps its choice.

The first two also include words again, with the "Skills for new words" of the settings. The
switches in the details turn on single skills instead. If there are excluded words, the row of filters
in the library shows their number, and a tap lists them.

An excluded word keeps its level, that of its weakest reviewed answer, in the statistics, milestones, characters
and reader. One that was never reviewed is in no level.

### Reset and remove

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

The library switches between all cards and a scheduled view, and a text search covers the
chosen one. It looks in the entries and in the user's notes. The scheduled view has the cards with an active direction due within seven days,
in the order of their next review, under a heading for each day; what is already due,
new words included, comes first as "Due now".
Both load 500 cards at a time, more while scrolling, and show the total. A review
session loads all due cards.

Both views can be filtered, together with the text search. A row of chips below the search
shows the filters that are on; a tap removes one. "Tag" opens the tag picker, with a search, to
add tags. With several, "Any of" in front of them switches to "All of": words with any or with
all of the tags. "List" does the same for lists, always with any of them. "Filter" opens a panel with everything, tags and lists included. All conditions
that are set must be met:

- **How well known:** the levels of the bars on the card. A word counts as its weakest
  answer that was reviewed; it is New if none was.
- **Skill:** words in which Read, Speak or Listen is turned on and no longer locked. The
  other conditions and the order then look at this skill only. In the scheduled view, the
  skill itself must be due within the seven days, and the words are grouped by its date.
- **HSK level:** 1 to 7, one or more, as stored in the dictionary entry and shown on its card. Common words
  fit well; for rarer ones the dictionary's level is only rough, and AI entries have none.
- **Often forgotten:** one answer was forgotten at least twice, as counted on the card.
- **Not reviewed:** "Excluded" words, or those with "Some skills off". "Excluded" and a skill cannot be combined, and
  the scheduled view does not offer it.
- **AI entries** and **untagged** words.

All cards can be ordered by date added (the default), next review, least known, most
forgotten or pinyin. The server filters and sorts the whole library, so totals and pages are
those of the filtered words. A card that no longer fits after a change stays until the next
load. View, text and filter are kept until the app is closed, the order also after that.

## Review

Each flashcard has five FSRS-7 directions: Hanzi to meaning,
Hanzi to pinyin, meaning to Hanzi, meaning to pinyin, and pinyin to meaning. Each
has its own schedule, which aims for the retention the user chose (93% by default). They are active
unless their skill is [turned off](#skills-that-are-turned-off).

A prompt (Read, Speak or Listen) is due when at least one of its answers is. A session
takes as many as fit in the chosen length, five minutes by default, assuming 17
seconds each: 18 prompts. The lengths are 3, 5, 8, 10 and 15 minutes. Above the first card, one tap changes the length of
this session only, using what is loaded; the row is there until the first answer, and only if more is due than fits in three
minutes. If not all fit, reviews are taken before new prompts. Those
taken are asked longest due first.
A new word counts as three prompts, so a session starts at most six. Every card gets its first prompt before any card gets its second, because
the answers of one prompt give away the next. The end screen shows how many words were
reviewed, lists those forgotten at least once, tells how many prompts are still due and
offers another session or, if there are none, the next two days. What is due
follows the server's clock, not that of the device. If loading fails, it
says so, offers to try again, and tries by itself when the connection or the user returns. When
the app is opened again after midnight or half an hour or more, a session not started yet and the end
screen are loaded again, and so is the library; a session in progress stays as it is.

A word never reviewed before also shows with its answer which of its characters the user
[knows with another reading](#reading-a-text).

A word never reviewed in any direction is introduced first: the user sees the Hanzi and
chooses "Show me", which reveals the answer, or "I know this". Known words are asked at
once, others after five other steps, or at the end if fewer are left. Nothing
about the first look is saved, so it appears again if the session is left before the
first rating. Every answer rated Again, of a new or older word, comes back in the
same way, without the answers that were right, until it is remembered. "Skip for now" on such a
repetition leaves it for another session; nothing is saved by skipping, and it can be undone.
When a session already has as many prompts as planned, a repetition replaces the last prompt not shown yet, which
waits for the next session. Only when no other prompt would come in between does the session get longer.

Speak and Listen of a new word are locked until every
active Read answer has left the learning state. They then become due one day later, and
continuing with the next two days does not bring them up on the same day. A
Read answer leaves that state with its first Good or Easy or, after an Again, usually
with the second Good.

Read shows Hanzi and Speak shows the definitions. Listen plays the word at once
and has a button to repeat it; it shows pinyin instead if that is chosen in settings or
the device has no Chinese voice. The browser may block the sound until the first tap.

"Show answer" or a tap on the card reveals the answer, and only then the ratings appear.
The user rates (Again, Good or Easy) every active answer that shares the prompt,
including those not due yet, each in its own ring of a quarter circle in the bottom right corner, or
bottom left with the left-handed setting. A single answer has the inner ring. The buttons show icons and intervals, and each ring continues
down to the edge of the screen with the symbol of its answer; "?" at the top explains them.
Screens at least 768 pixels wide have a rectangular panel per answer below the card instead. The last rating moves on by itself. With "Confirm ratings with a button",
at the top of a review and in the settings, ratings can be changed until the button in the corner is tapped;
leaving before that saves nothing. With a keyboard, Space shows the answer and later confirms, but never rates,
1 to 3 rate the outlined answer, the left and right arrows outline another one and Enter also confirms. "?" also lists all shortcuts.

The server reschedules each rated direction and adds the rating to its history, all
or nothing. The next card is shown while the answer is saved. If saving fails, the card
comes back after the current one and is rated again. From the moment of the rating until the server confirms the answer, it is
also kept on the device. If it is not rated again, for example because the app was closed, it is
sent when the app, the next session or a new login starts, or when the connection or the user returns, on any screen, and counts from the time it was given. Leaving
right after the last rating saves it too. An answer that has to be repeated
cannot be rated before it is saved. An answer counts once: the server refuses it if the direction was
reviewed, reset or removed since the card was loaded, for example on another device, and
the app moves on. It also refuses an answer that was given before the last undo or reset of the
direction but arrives later. The word then simply comes up again. The device keeps an unsent
answer to a word that is not found for 30 days, in case it belongs to another user who signs in
again. The server also refuses answers for Speak and Listen while they are locked. The
second tap of a double tap neither rates nor skips a word nor shows the next answer.

"Undo last answer", an icon at the top that is also on the end screen, returns to the previous step.
The server removes the last rating of each answer from the history and restores the exact
schedule that was saved with it. Only one step can be undone, and only until the
review screen is left or another session starts. The server refuses it if the
answer has been reviewed again or the word was reset since then.

With the library's default weights, an answer rated for the first time comes
back after a minute for Again and about 2 days for Good (5 at Relaxed, 7 hours at
Thorough, where only the second Good ends learning). A first Easy is an override: it
is calculated as Good but waits up to 14 days. No interval is longer than 360 days. Each
rating button shows its interval, calculated by the server when the card was loaded.

### Limited sessions

A session covers all words unless the user limits it. The filter icon at the top of a review
shows the HSK levels, tags and lists that have due words, with their number, and starts a session with
words that have one of the chosen levels, are in one of the chosen lists, and have any or, after a switch, all of the chosen tags. It is
only there before the first answer and if a due word has a level or a tag or is in a list. In the library, "Review
these" starts a session with the words that fit the filter and text search, if one of them is due; with the
filter "Skill", only that skill is asked.

A limited session names its tags, lists or conditions at the top, next to "All words", which starts a
normal session with one tap. Its end screen counts what is still due in the chosen words
and in all words. The limit is part of the address and ends when the session is left: the Review
tab always starts with all words.

### End of a session

X leaves a session for the screen from which the user came, or for the library if the app was opened in the review.

The end screen names the forgotten words, three at first. A tap on one of them, or on a word that reached a
higher level, opens its dictionary card in place. The screen offers one next step: another session while
something is due, or all words after a limited session. Only when nothing is due does it also offer the
next two days, practice, [mixed practice](#mixed-practice) and a suggested word.

After a session of eight minutes or more, also if that length was chosen only for this session, the screen offers up to three well-known words as
well, even while something is due. They are Solid or Strong, not due and not reviewed in the last 24 hours, and
fit the limit of the session. They are drawn at random; the one not seen for the longest time is twice as likely as the one seen last.
Each is asked in one skill, the one not reviewed for the longest time. They continue the same session, once, and their ratings count.

 Without any words to review in the library, the review leads to the search.

### Practice

Words that are often forgotten and still Shaky or Familiar can be practiced on their own. The end
of a session and the screen shown when nothing is due offer this only if there are such words and nothing is due. In the library, the filter
"Often forgotten" and any filter by tags have a "Practice" button for the words shown, but not in the scheduled view. It appears if at least one of
them was reviewed before and is not due.

Practice takes as many words as fit in the session length, six in five minutes, most forgotten first. It asks the
one skill of each word that was forgotten most often. The word is shown with
its answer first, then asked until it was right twice, with five other steps in between. The
user only says "I knew it" or "Not yet". Up to two words of the library that are easy to mix up
with it are shown with the answer: those with the same Hanzi and another reading, those that sound
the same apart from the tone, or that have one other character. The compare icon above them compares the word
with all of them at once; see [comparing words](#explaining-and-comparing-words).

Practice changes neither the schedule nor the history, and the screen says so. A word with
something due is left out, because its review comes first.

### Mixed practice

"Mixed practice" in the More menu and at the end of a review opens a start screen. "New round" there asks DeepSeek for up to nine questions about four
words; opening the screen asks nothing.

- **Words.** Reviewed at least once, not excluded and not due, with up to four Hanzi. Often forgotten words that are still Shaky or Familiar come first, then
  the least known. Four are drawn from the first twelve. If one of these has a [similar word](#practice) that the user has met, it comes first.
- **Formats.** Each word is asked in two of them. A word with a similar one has two duels instead, one sentence for each of both. A mini mystery ends the round.
  - **Gap:** a sentence without the word, its English meaning, and four words.
  - **Riddle:** three clues in Chinese, from vague to obvious, and four words. "Next clue" shows the next one, as does a wrong choice. The answer is right if
    there was no wrong choice, however many clues were shown.
  - **Duel:** a sentence without the word, no English, and the two similar words.
  - **Wrong word:** a sentence in which one word was replaced by an absurd one, which the user taps. No English.
  - **Listen and build:** a sentence is read aloud, also slowly, and its words are put in order by tapping or dragging. If an earlier round on this device or the
    [sentences for grammar](#sentences-by-ai) have one with the word that was not heard yet, it is used instead of asking AI. Without a Chinese voice, there is a riddle instead.
  - **Reply:** a line of a chat with the word, and three replies. No English.
  - **Mini mystery:** a story of four to seven sentences and a question. The user taps the sentence from which the answer follows.
- **The answer** shows the right sentence or all clues with their meaning. A tap on a word opens its entry. "Remove question" deletes a bad question and its answer.
- **What is sent.** A theme chosen by the app, the four words and the similar one with pinyin and meaning, up to 150 random known words and a rough level.
  It takes a key, at least 30 known words and four to ask about.
- **What is checked.** A question is dropped if its word is missing, a clue has one of its characters, wrong choices are too few, or a sentence is longer than 20
  characters (28 in a story) or has more than one new word. Wrong choices that share an English meaning with the right word in the dictionary are left out, as is a
  duel of two such words. A story needs exactly one sentence that proves the answer. With fewer than four questions left, there is an error. Whether another wrong choice would fit too is not checked.
- **Keeping.** The last five rounds and their answers are stored on the device only and are not in a backup. A round that was left continues; a finished one can be
  played again and keeps its result until the first new answer. If the user leaves while AI writes, a message says when the round is ready.

## Statistics

The screen is in the More menu. The server calculates everything from the cards and the review
history of the user when it is opened. Days are those of the time zone that the device sends.
Undoing an answer, resetting or removing a word therefore changes past days too.

- **Reviews** are prompts: all answers of one prompt count once. The past shows 30 days or, once there
  are older reviews, up to 52 weeks from Monday on.
- **What is coming** has the prompts already scheduled for 28 days. Overdue ones count for today. Words
  never reviewed, skills turned off and locked skills are left out.
- **Levels** are those of the library filter. **Known** words are Familiar or better.
- **What you remember** compares each skill with the chosen retention. It counts answers of the last 90
  days that had been learned and were due; all but Again are remembered. It needs 20 answers, and calls
  a difference only what exceeds two standard errors.
- **Growth** shows how many of the current words were in the library, and known, at the end of each day,
  with at most 120 points. The stability after each answer comes from the schedule saved with the next
  one; where that is missing, the interval is used.
- **Often forgotten** lists up to five words that practice is meant for.

Without words or reviews, the screen says so and offers the next step instead of empty charts.

## Motivation

The app shows what the user achieved. It has no reminders, streaks, points or
comparisons, and never says what was missed. One switch in the settings, on by default, hides all of
it. Everything is calculated from the cards and the history, so undo, reset and removal
change it too.

- **Welcome.** If the last answer to any word is 14 days old or older, the first card of a session has
  a line that welcomes the user back.
- **End of a session.** Up to three words that reached a higher level, or else the skill that did; the
  first review of a word does not count. Also one sentence: a word that was forgotten twice or more and was
  known now, or else what was still known after 30 days or longer. Both count only answers that were
  learned and due, and words not forgotten in the session. The app takes this from the
  answers it just saved. Practice shows none of it.
- **Milestones** count words that are known (Familiar or better), different characters in them, and words at Strong.
  The highest number of words so far counts, and every character that was ever in a known word, so
  forgetting takes nothing away. The most important one reached in the session
  appears below the buttons of the end screen, loaded after them.
- **Weekly rhythm.** The user may choose 1 to 7 days a week; the default is no plan. A day counts with one review,
  weeks start on Monday, and past weeks are not shown.
- **In the statistics:** a bamboo grove with a segment for every five words known at the best time, up to 10,000 words, the milestones with
  their dates, the days learned, and a character that at least three words of the library share, another one each day.
  Each time the screen opens, luck decides whether fireflies, a bird, a butterfly, a lantern, a panda or a shooting
  star appear in the grove. More known words make each more likely, up to 1,000 words. The app never mentions them.
  The moon shows its approximate current phase, as seen from the northern hemisphere.

## Grammar

More, "Grammar" lists all 173 grammar points by chapter, and can be limited to one HSK level. Each says how many of the
words it needs are missing, meaning neither in the library nor marked as known.
About 30 very basic words, such as 我, 的 or 不, never count as missing; they are listed in [grammar.ts](../src/lib/grammar/grammar.ts).

- **States.** A point is new until the user puts it into learning or marks it as known, with two buttons in the list and on the point. A second tap makes
  it new again, and a known point can go back into learning. "I know a level", in the menu next to "Practice", marks all points up to an HSK level as known, also those in learning, and can be undone.
  States belong to the account and are part of a [backup](concepts.md#backups).
- **Next for you,** on top, is the easiest new point whose words the user has. There is none while searching, or if every new point lacks words.
- **Search and filters.** The search finds English terms such as "passive", the Chinese words of a pattern such as 虽然 但是, and their pinyin. Points can be
  limited to a level and to new, learning or known ones. A point whose state was just changed stays until the filter changes. The dictionary search finds no grammar.
- **Chapters.** A bar at the top says which chapter is on the screen, and opens the menu of all. The heading of each chapter says how many of its points are new,
  in learning and known, also as a bar. It counts the whole chapter, whatever the filter shows.
- **Missing words** lists these words for all points shown, with the points that need them, and adds one or all of them.
- **With your words,** below the examples of a point, has the [sentences that AI wrote](#sentences-by-ai) for it.
- **A point** shows its pattern, an explanation, examples, the words it needs, and, if there are any, common mistakes and similar points. Links that stay
  at the top lead to these parts, each with its own color. The texts come with the app and
  are marked as written by AI.
- **Chinese** has pinyin and the colors of the tones everywhere. A tap on a word opens its entry.
- **Links.** The card of a word such as 把 lists the points about it, below its meanings and the easiest first. Only the entry with the right reading has them:
  得 (de) and 得 (děi) lead to different points. Explanations of [sentences](#explaining-a-sentence) and of examples link to points too. A point opened from there lies over the
  screen, which stays as it was.
- **Highlights.** In correct sentences, the fixed words of the pattern have a colored box, and what fills a slot is underlined and named, such as "object".

### Grammar practice

"Practice" on the grammar screen asks about points in learning, without due dates. It changes neither the schedule nor the state of a point.

- **A round** has up to ten questions about up to five points: those missed last come first, then those never practiced, then those practiced
  longest ago. With fewer points, each is asked up to four times. Without any in learning, the screen says so.
- **Order:** the parts of a pattern are mixed with two that do not belong. The English meaning is shown, and the pattern with blanks for its Chinese words. A tap puts a part
  into the next empty place or takes it back; dragging puts it anywhere, and the parts there move over. The other words stay in place, because they could often stand elsewhere. Other
  right orders count too, such as 今天我去 for 我今天去.
- **Sentences:** the four examples of a point, up to eight more that only practice has, and the user's [own](#sentences-by-ai).
- **Gap:** a fixed word of the pattern is missing, with four choices. The wrong ones were chosen by hand for each sentence.
- **Pick:** the wrong and the right sentence of "Watch out".
- **The answer** shows the right sentence with its pattern and why, and leads to the point.
- **Results.** For each point, the [account](#training-results) stores whether all answers of the last round were right, for the last five days it was practiced. A point left
  before its last question does not count.
- **Mark as known?** If the last two of these days were good, the result of the round offers it. It can be undone there. A point put into
  learning starts without results.

### Sentences by AI

DeepSeek writes sentences for grammar points from the user's words, only on a tap and with the user's key.

- **Where.** "New sentences" at a point asks for three. "New sentences with my words", at the first question and at the end of a round, asks for as many
  as the round has questions, for its points or those of the next round. A new round then starts with them; if the user is already answering, they wait for the next one.
- **What is sent.** For each point its pattern, one marked example and the sentences that are there already, also those of practice, and of the user up to 150 random known words,
  up to ten of the least known words in learning, and a rough level. It takes at least 30 known words.
- **What is checked.** A sentence is dropped if it lacks words of the pattern, marks unknown parts, is longer than 20 characters, is there
  already, or has more than one new word. A gap without three different wrong words is left out, and the sentence is then only put in order.
- **Saved** with the account, at most ten for each point. Points that are full are not asked for. If saving fails, "Save again" tries it once more without paying.
- **In practice** they are mixed with the examples of the app and marked as AI. "Remove sentence", after the answer, deletes the sentence and
  takes the answer out of the result. Deleting can be undone.

## Characters

More, "Characters" shows every character of the words in the library or marked as known, the most common first. It is known if one word
with it is known as in the [reader](#reading-a-text), and learning otherwise. The number can be lower than the milestone, which counts every
character that was ever in a known word.

- **How far.** The screen says how many of the 100 most common characters are known. It counts among more of them, up to 3,000, as
  the user knows more.
- **More to discover** limits the list to known characters that have another reading in one of the 5,000 most frequent words.
- **A tap** opens the character card for each known reading, with the other ones below: their meaning, and the words with that
  reading as on the card, here also the character as a word of its own.
- **Colors.** Characters still being learned are amber and underlined, as in the reader. A legend above them says so.
- **Dots** on a character stand for its readings, those in the user's words and those in the 5,000 most frequent words. Known ones are
  filled. A character with a single reading has none.
- **Groups.** More than 100 characters are grouped by how common they are, such as 1–100 or 501–1000, each with the share that is known. The
  first group that is not complete is open. A filter hides groups without a match; with 100 matches or fewer there are no groups. One button
  opens or closes all.
- **Next most common characters**, above the user's own, lists the most frequent characters in books that are in none of the user's words,
  first three and on request twelve. Their cards offer words to add.

### Character training

"Train characters" asks ten characters from words reviewed at least once or marked as known. It changes neither the schedule nor the history,
nor what counts as known. The last five answers for each character and the choices of characters are stored with the [account](#training-results), the last 30 characters
and the chosen group on the device only.
The device therefore chooses the ten characters, and the server makes the questions about them.

- **Recall:** the character alone. The user says "I knew it" or "Not yet" after seeing the answer; one reading is enough.
- **Gap:** a word of the user with two to four characters, one of them missing, and its meaning. Of the four choices, no wrong one makes another
  word of the library, however large it is.
- **Lookalikes:** reading and meaning, and four characters that look alike. These share a rare part, such as 青 in 请 and 情, or are in a
  fixed list of simple shapes, such as 未 and 末.
- **Choice.** The three kinds take turns as far as a character allows. Characters missed lately (the last answer, or two of the last five)
  come most often, those still being learned twice as often as known ones, and those of the last three rounds only if there are too few others.
- **Reason.** Each question says why it was picked, the first that fits: you chose it, missed lately, not trained yet, still learning, to refresh.
- **Groups.** Rounds come from all characters, or only from those missed lately, still being learned or not trained yet. The choice is kept. A
  small group gives a shorter round; while a group is empty, rounds use all, and the app says so.
- **Train soon**, on the card of a character on the Characters screen or in the result, puts it at the start of the next round, whatever the
  group. With more than ten, the others wait for the round after. It is used up by an answer, not by leaving the round.
- **Leaving out.** "Do not ask" on that card, or "Do not ask again" with an answer, stops all questions about a character.
- **Screen.** Like the review, it has no footer, and its buttons stay in place near the thumb. An icon at the top opens the rules, the groups,
  and the characters chosen or left out, where a tap takes that back. A new group applies to the next round, which can be started there.

## Tone training

More, "Train tones" has two sides, "Hear" and "Speak"; the last one used is remembered. Hearing plays words of one or two
syllables, and the user taps the tones they heard. For speaking, see [below](#speaking-tones). It changes neither
the schedule nor the history. The last eight answers for each tone or pair and the choices of tones are stored with the [account](#training-results), the last 80 words and
the chosen group on the device only.

- **Heard, not written.** Answers are judged by the spoken tones, while pinyin in the dictionary has the unchanged ones. Of two
  third tones, the first becomes a second. 不 before a fourth tone becomes bú. 一 at the start of a word becomes yí before a fourth
  tone and yì before the others. The answer explains such a change.
- **Words.** Up to 15 for each sound, those of the library first, then original entries up to rank 8,000. Left out are
  words with several readings, words that speakers or dictionaries pronounce differently (weak endings as in 出来, optional
  neutral tones, dates and numbers with 一, exclamations), and entries that did not come with the dictionary.
- **A round** has ten words: up to two different single tones, not certain yet if possible, then pairs. Uncertain
  sounds come more often, none more than twice. Words heard lately are avoided.
- **Certainty** follows the last five answers: certain with four right in a row or at most one mistake in five, if the latest was right;
  "missed lately" with two mistakes or more, or if the latest was wrong.
- **Groups.** Rounds come from all tones and pairs, or first from those missed lately, getting there or not heard yet. The choice is kept.
  A group too small for a round is mixed with others, because the answer would be known otherwise. An empty one gives a round from all, and the app says so.
- **Train soon and leaving out.** A tap on a field of the table offers "Train soon", for the next round, and "Do not ask". The answer offers "Do not ask
  again" too. This works as in the [character training](#character-training), but for a tone or pair, not for a word.
- **Reason.** The answer says why the tones were picked. The question does not, because that could give them away.
- **Screen.** A round has no footer and keeps its buttons in place. On a phone, the tones are a quarter circle in the corner of the thumb, as for the
  [ratings](#review): read from left to right, with the first syllable in the outer ring for the right hand and in the inner one for the left, and the way on in the corner. It is the same circle, with the same sizes, as for ratings. The left-handed
  setting applies. Wide screens have rectangles. The buttons to hear the word again or slowly are centered above. A chosen tone is filled. The
  start screen stays, because Safari allows sound only after a tap.
- **After a mistake** two buttons side by side play the word and a real word with the chosen tones, to go back and forth between them. It has the same
  syllables if the dictionary has such a word, however rare. Otherwise the voice says these syllables in the chosen tones, from characters with a
  single reading, and the answer says that there is no such word. If that is impossible, as with a neutral tone, a less similar word is played.
- **Without a Chinese voice** the screen explains how to install one.

### Speaking tones

Words, rounds, groups, "Train soon", leaving out and certainty work as for hearing, but with answers and choices of their own.

- **Question.** Hanzi, pinyin and meaning, and why a word is spoken differently from how it is written. The word can be heard
  first if there is a voice. The reason is shown at once, as it gives nothing away.
- **Recording.** A tap starts it. It ends after a pause of 0.7 seconds, with a second tap, or after 4 seconds. The microphone is on only meanwhile.
- **Pitch** (default). The app measures the melody on the device and compares it with all tones or pairs. It draws the
  voice over the expected melody and names the tones it heard. It does not notice a wrong syllable. A neutral ending is judged leniently.
  Pairs that sound nearly alike, such as 1 – 2 and 1 – 3, can be mistaken for each other. After five clear
  recordings it also considers how high the user usually speaks; only that range is stored, never a recording.
- **Strictness.** Five levels from very lenient to very strict, normal by default, in the settings and where tones are spoken. It is stored with the account,
  applies from the next recording and only to pitch. Results already counted stay.
- **Recognition.** The browser writes down what it understood, and the app compares the readings syllable by syllable, as in the
  [pronunciation practice](#settings-and-speech). The choice is offered if the browser has speech recognition. If that is refused or
  offline, the app says so and uses pitch until it is opened again.
- **What counts.** The best of the first two clear attempts, saved once it is certain: a first right one at once, a first wrong one after
  the second attempt or when moving on. An unclear recording is no attempt, and a word without any is not saved.
- **Keys.** Space records, Enter goes on.

## Training results

Answers and choices ("Train soon", "Do not ask") of the character, tone and grammar training belong to the account. The device keeps a copy, so an answer never waits
for the connection; what could not be sent is sent with the next answer, when a training is opened, when the app starts, or when the connection or the user returns. Opening a training first loads what was answered on
other devices. If two devices change the same character, tone or point, the one that sends last counts.

Results from before 2026-12-27 were only on the device. They are added to the account by themselves, except where it already knows something about the same item.

## Settings and speech

Session length, retention (Relaxed, Normal or Thorough), pinyin for Listen, confirming ratings, the left-handed layout, reading aloud on tap, the skills for new words, how strictly spoken tones are checked, motivation and the weekly rhythm are stored with the account and apply on all
devices. Character display preferences and the optional DeepSeek API key are stored in
browser local storage on that device, not in the user's server account. The
key is accessible to scripts running in that browser origin and is sent
directly to DeepSeek for every AI feature.

Phrases can be read aloud with browser speech synthesis. Tapping a character of a word or
example sentence reads all of it and opens the character's details; "Read aloud when tapped" in the
settings, on by default, turns the sound off. In a review this works only once the answer is shown. Users can also
practice pronunciation: browser speech recognition transcribes the attempt,
and the app compares the known readings of the recognized characters with the
expected pinyin, syllable by syllable. This checks what the browser understood
rather than scoring the audio itself, and it does not affect reviews. Both
features depend on available voices and browser support. If speech recognition
fails or is refused, a message explains why; in the installed app it suggests
opening Cipai in the browser.
