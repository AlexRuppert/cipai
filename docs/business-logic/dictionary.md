# Dictionary

The dictionary holds characters and words/phrases with Hanzi, pinyin and
definitions. Entries may also have examples, measure words and ordered
segments. A phrase's identity key combines normalized Hanzi and normalized pinyin. How the entries are made is described in
[dictionary data](../dictionary-data.md).

Tapping a character opens its card. Below the meanings, it lists up to six of the user's
words with the character, the best known first, and three others that one tap adds. These are chosen by [HSK level](#levels-and-meanings) and frequency together,
where a word must be three times as frequent to come before one of the level below and an estimated level counts as one higher, and are listed with the lowest level first. Words marked as known count as the user's. Only
words with the same reading are listed; the neutral tone fits every other. A tap on a word opens
its entry on top, so a review is not left. The parts of the character are shown with a short name, such as 冂 "frame". A character that is one picture, such as 日, or
consists only of strokes, such as 十, has none.

Dictionary search looks for Hanzi, pinyin (including toneless forms), or
definition text. Pinyin is searched in its [stored form](../concepts.md#pinyin). It returns up to 50 results. Their
order weighs how well a word fits against how often it is used: an exact match
comes before a word that starts with or contains the text, a first meaning before a later
one, and a frequent word before a rare one. In "to speak; to talk", each translation counts by itself. A character that is mostly a part of words, such as 春, comes
after the word that one says, 春天. Hanzi typed exactly always come first. A space or an apostrophe between syllables counts, so "xi'an" finds 西安 before 先. A text that is both
pinyin and English, such as "he", finds both. Words of HSK 1 to 4 come a little earlier, and a reading that is not taught comes after the one that is.

More than the text itself is searched, but its own matches come first:

- **Other forms of English words:** "shoes" finds "shoe", "bought" finds "to buy" and "running" finds "to run".
- **Other words for the same thing,** such as "fridge" for "refrigerator" and British spellings.
- **ü typed as u:** "nu er" finds 女儿.
- **Other tones,** if no word has exactly the typed ones: "ni3 hao" and "bú shì" find 你好 and 不是.

If nothing is found, the first of these that helps is searched instead, and a line above the results says so, such as "Results for “restaurant”":
traditional characters in simplified ones, the English word that is not finished yet ("beautif"), typing errors, the text without words such as "I am", and only the most
telling of its words ("play basketball" finds 篮球). The first two need no such line.

A Chinese text that has no entry itself, such as a sentence, is also split into its words, as in the [reader](reading.md). They are listed in the order of the text, each once with its
likely reading, below entries that contain the whole text. Idioms, sayings and everything else with an entry of its own are found as before and never split, also if
a full stop was copied along or the entry lacks the comma that was typed. Idioms inside a sentence stay whole, up to eight characters. Texts of more than 300 characters are only for the reader.

The dictionary is searched while typing, after a pause of 0.15 seconds, from two letters or
one Hanzi on. AI is only asked on submitting. Results stay in memory for five minutes, or until
a word is added to or removed from the library.

## Levels and meanings

An entry shows the HSK level that the syllabus of November 2025 gives the word, such as "3 HSK" or "7–9 HSK". For any other word it shows an estimate, such as
"≈ 5 HSK": the level whose number of most frequent words includes this one. Without a known frequency, as for 网约车, there is no level. Cards of characters show only official ones.
The number with # is the place of the word by how often films and books use it.

Beside the level stand the parts of speech, such as "verb, noun", for the official words and for idioms. Others show none.

All words of HSK 1 to 4 have an example sentence that comes with the app, mostly with words of the same level or below. These have no robot, users cannot change them, and mistakes in
them are corrected for everyone with a new edition of the dictionary. An example that AI or a person wrote before stays.

For the official HSK words, the one to three meanings to learn first come at the start. For 42 of them, the usual meaning was missing and is added by hand. Notes such as "Taiwan pr." come last. Old meanings and references to variants
are left out, unless an entry has nothing else. An entry that only names another word, such as 一点儿, also shows the meanings of that one. Words with only old meanings are never suggested.

## Correcting entries

Every user can correct the meanings, example and measure word of an AI entry with the pencil on
its card, also when its answer is shown in a review. Everyone sees the correction, and the form says so. If two
people change the same field, the second one sees the other version and chooses; changes of
different fields are both kept. Original and custom entries are refused. The owner can
correct any entry and delete AI or custom ones with the
[`entries` commands](../development.md#correcting-and-deleting-entries). Deleting an AI or custom entry removes it, or
retires it while a flashcard or longer phrase uses it: dictionary search hides
it, and existing cards keep working. Adding it again, by its Hanzi and pinyin or
to a library, restores it. It is removed when nothing uses it anymore. Original
entries cannot be deleted. A new edition of the dictionary changes neither what was corrected nor what AI or a user wrote, and keeps every word that something uses; see
[existing databases](../dictionary-data.md#existing-databases).

## AI search

AI search is a separate mode, not a fallback for dictionary search. It sends
the query from the browser to DeepSeek and maps the generated response into
dictionary-shaped entries. Entries without usable Hanzi, pinyin or definitions
are dropped, and an unusable response shows an error. AI output can be
inaccurate. An AI entry is saved
to the shared dictionary when it is added to a library if its key does not
already exist. Saved AI entries keep the source `LLM`, and
every card of an AI entry carries a robot icon.

The pencil in the field of the dictionary search opens a pad to draw a character that the user cannot type. It is hidden while
pinyin or English is typed. "Ask AI" sends the drawing to DeepSeek and shows up to ten characters, best first, with their pinyin if the
dictionary has them. A tap adds one to the search, whose results are there when the pad is closed. The offered characters stay
while the user draws on. The same drawing is not sent again until the app is closed. AI answers only in simplified characters, also for a traditional one.

The search keeps its text, mode and results while the user is on another screen, until the app is closed. An answer of AI
also arrives after leaving, and coming back never asks AI again. A link from another screen searches the dictionary.

For a sentence, AI search shows the same words from the dictionary at once, and the answer of AI above them when it arrives. They stay if AI fails or there is no key.
After a dictionary search, the switch in the search field asks AI about the sentence as a whole.

Switching between dictionary and AI repeats the search with the current text. A
dictionary search without results offers to ask AI. The empty search screen lists the
last 10 searches that found something, stored on the device only. A search made by typing counts
once the user leaves the field or submits it. Below them are the suggested words.

## Explaining and comparing words

"Explain" on a card in search, library, reader and word popups asks DeepSeek when and how the word is
used, including a typical mistake, and for up to two similar words. The explanation is saved with the
entry and seen by everyone. The card shows how the word is used without a tap; the line folds out to the
similar words, and starts open for a new explanation. A similar word opens its card and can be
added, if the dictionary has it. Everyone can ask again, which replaces the explanation, or delete it. After deleting an answer of AI, here
and in the sections below, a message offers "Undo" for a few seconds, which saves the same answer again. Review cards offer it only in the [entry opened from them](review.md#review).

For an entry with more than three meanings, the answer also picks the two or three to learn first. Cards and reviews show only these, and "+14 more" folds
out the others. Short rows of lists, the tries of new words and requests to AI use them first too. Without picks, the first five meanings are shown, or all if there
are at most six. Words explained before this was added get picks with "Explain again". A picked meaning that is corrected loses its place.
Cards of characters show all meanings.

If the entry has no example or no measure word, the answer may add them to the entry. What is already there is
never replaced, and deleting the explanation keeps the additions. The entry then counts as an AI entry:

- it has the robot icon, and every user can correct it, including its meanings;
- the library filter "AI entries" includes it;
- a new edition of the dictionary still renews its meanings, and its measure word if it knows one, unless they were corrected;
- the owner can delete it, and seeding brings the original back;
- it stays in the suggested words, character training and tone training, unlike entries that AI wrote.

Sentences with a translation look the same everywhere: examples of entries and comparisons, grammar and answers of practice. A tapped word opens its card,
and beside the sentence it can be heard, or copied and searched in the dictionary from one menu, because the browser cannot select its text.
The reader has the same menu for the sentence of a tapped word. Sentences that are wrong on purpose can be copied and searched, but not heard. Examples of entries and comparisons highlight
the word they are for. Their words are found when the example is shown; until then, or without a connection, only the characters are there.

The unfolded example of an entry has its own "Explain" next to the translation. The answer is that of a
[sentence in the reader](reading.md#explaining-a-sentence), but saved with the entry and seen by everyone, who can ask again or
delete it. It does not make the entry an AI entry. After a correction of the example it is no longer shown. Its words open their card
if the dictionary has them; without pinyin from AI, this is the most frequent reading.

An answer of AI search that is not in the dictionary yet can be explained too, but the explanation
is kept only while the app is open.

Two to four words can be compared: with the compare icon in the last line of cards in search and library, where the
selection stays when searching again, or with the same icon next to a similar word in an explanation or
above the similar words in [practice](review.md#practice). The sheet
gives the deciding difference in one line, and for each word when to use it and an example. The example is
added to the entry if it has none, with the same effects as above. Comparisons themselves are not
saved. While the app is open, the same words in any order are not asked again, except with "Ask again".

An answer that is still loading goes on when its card or sheet is left. Without a key, a tap explains that one
is needed and leads to the settings.

## Memory aids for characters

"Memory aid" in the last line of a character's card asks DeepSeek for one sentence made from the character's parts, such as
亻 and 木 for 休, with a hint if a part gives the sound. It is saved with this reading of the character and seen by everyone, with the
robot icon. The line folds out to "Suggest another", which replaces it for everyone, and "Delete memory aid". Sent are the
character, its pinyin and meanings, its parts with theirs, and the memory aid to be replaced; nothing about the user.

The button is missing if the dictionary knows fewer than two parts that are more than a stroke, as for 人 or 日. A new edition of the
dictionary never changes memory aids. Another user may see a change up to five minutes later, because devices keep
characters that long. Memory aids for words are different: they are private, see [notes](library.md#notes).

## Word families

"Word family" next to "Your words with 电" in a character's card asks DeepSeek for the core meaning of the character and two to
four words that show it, each with its literal sense, such as "electric brain" for 电脑. The core meaning is one line that folds out to the
words, and is open for a new answer. A tap on a word opens its entry, and one tap adds it; a word that the dictionary lacks is only shown.

The answer is saved with this reading of the character and seen by everyone, who can also ask again or delete it. Only the character, its pinyin
and meanings are sent. Words in which the character is missing or has another reading are dropped; with fewer than two left, an
error is shown and nothing is saved. The button is missing if the card lists fewer than two words. New editions of the dictionary and the
delay for other users are as for memory aids.

## Suggested words

"New words for you" is on the empty search screen and at the end of a session when nothing is due. It
shows three words, one after a session, more on request, and can be folded away, which the device remembers.

- **Choice.** Frequent words of the source dictionary, up to rank 30,000 and four Hanzi, that are not in the library
  and not marked as known. All characters, or all but one, are known in the same reading. The 1,500 most frequent words are
  suggested without that, but later. A character counts as known if a word with it was reviewed at least
  once or marked as known.
- **Order.** By frequency. The user's level is the highest one of which they know at least half of the official words. A word without an official level comes three times later for
  each level that its estimate is below that, because 这个 and 看到 are no news to somebody who knows HSK 4. A word with a new character comes after others that are up to 3 times rarer,
  a single character known from a word up to 4 times, and a word without known characters up to 40 times.
- **Left out.** Insults and sexual words, names (common ones such as countries stay), references to other entries,
  words that are only grammar, and single characters after rank 1,000. This goes by the wording of the entry.
- **Answers.** "Add" uses the skills for new words, "I know it" adds the word [as known](reading.md#words-the-user-knows-already), and "Not now"
  hides the word for 30 days. The last two can be undone until the next answer.
- **Empty library.** Instead, the 40 most frequent words are a list to choose several from, as in the reader.
