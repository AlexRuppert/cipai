# Reading a text

"Reader" in the footer splits a Chinese text into words of the dictionary. A search with six or more
Hanzi, or one with two or more that finds nothing, offers "Read this text".

- **Start.** The reader starts with "My texts" each time the app starts. Coming back from another screen
  shows the text that was left open, or the list if the user had returned to it. What was typed for a new text, or as
  the topic of a text by AI, is still in the form until it is used or cancelled, or the app is closed. The same holds for changes to a saved
  text that were not saved: "Change this text" shows them again, and "Cancel" discards them. The list comes back at the same place.
  An open text hides the footer; the arrow at the top left leads back to the list, which has it.
- **My texts.** Up to 500 texts are saved in the account, changed and deleted, also several at once with the list icon. Their number is
  in the search field, and the limit is shown once 90% of it is used.
  A new text is saved by itself; one from the search only with "Save this text". Without room, a text can
  still be read. A text can have a title, which is not part of what is read; without
  one, the list shows the start of the first line, at most 20 characters. How far each was read and the chosen readings stay on the device.
  A text that is not saved is the first in the list, until another one is opened.
- **In the list,** each text shows the share of known words, a rough HSK level and the date it was added, or
  last changed if it is from before that date was stored. The level is that of HSK 3.0 whose number of most
  frequent words covers 80% of the running words. It is not shown below 20 words of known frequency. The
  [levels of the words](dictionary.md#levels-and-meanings) are not used, because the syllabus lacks many common ones, such as 你好.
  A text is split into words when it is saved or changed, and its words, pinyin and level are stored. Only
  what the user knows of them is looked up each time. Opening a text also updates what is stored, so that
  entries added to the dictionary since then count in the list too.
- **Search and filter.** The list is searched by title, by Hanzi or by pinyin, in every spelling that the dictionary
  search accepts. Pinyin starts with a whole syllable and is not found across punctuation; an unsaved text is
  only searched as it is written. Filters are who wrote a text (the user or AI), finished or not, the HSK level, the known share and the days
  on which texts were added. The order is the newest, the most known or the lowest level first. All of this is kept until the
  app is closed; a new text clears search and filters.
- **Finished.** A button below a saved text marks it as finished, or takes that back. The list shows it.
- **Display.** Characters have the colors of their tones, with pinyin below all, only the unknown or no words. Pinyin changes with a button at the top;
  tone colors and the marks for words and [grammar](#help-for-a-whole-text) are in the menu next to it, as is changing the text.
  New words have a dark blue background with a dashed line, words being learned or not reviewed yet a dark
  amber one with a solid line, and known words nothing. "Color by tone" and "Mark new and learning" in the menu turn
  the colors and these marks off.
- **Sound.** A tapped word is read aloud, unless "Read tapped words aloud" in the menu is off.
- **Known with another reading.** In a word that is not known, a violet dot marks each character that the user
  [knows](characters.md#characters) with another reading only. "Mark new and learning" turns it off too. The details of the word say it in a sentence, such as
  "You know 行 as háng, from 银行. Here it is xíng." The neutral tone does not count as another reading.
- **Selected sentence.** A tap on a word gives it a strong color and its whole sentence a soft band, and scrolls the sentence into view above the details if it fits.
  The details have one row above the word: a dot in the color of its level, "I know it", and the buttons for the sentence.
- **Small marks** above a word say where a tap is worth it: the violet dot, a pink diamond for a [special meaning](#help-for-a-whole-text) and a square for grammar.
  The line with the numbers of known, learning and new words ends with the marks that the text has; a tap on them unfolds what they mean.

- **Splitting.** The server takes the split with the most frequent words, without AI. Traditional
  characters find the simplified entry. AI entries with more than four Hanzi are left out, because
  a sentence is not a word. A family name followed by rare characters counts as a name. For some words, such as 才能 and 的话, the words
  beside them decide whether they are one or two.
- **Readings.** The usual one is shown, with rules for common cases, such as 得 after "I", 空 after 没 and 还 before 钱.
  With [help by AI](#help-for-a-whole-text), it is the one that AI says for this place. Another one can be chosen; it then applies to this word in
  the whole text. The share of known words and the search by pinyin always use the usual one.
- **Status.** Known means that Read is at least Familiar, or that the user said "I know it".
  Learning means any other word in the library. If Read is off for a word, its other skills decide.
- **Share.** "You know 78% of this text" counts each word as often as it occurs. Names, numbers and
  text in other scripts do not count.
- **Words to prepare.** The tab "to learn", with the number of words and grammar points, lists the words that are new, the most frequent in general and in the text first, and those being
  learned, the least known first. A tap unfolds a word to its card with its first sentence in the text, and "Expand all" does that for the whole list.
  Several new ones can be added at once, with tags and the skills for new words, or marked as known; nothing is chosen in advance.
- **Length.** The first 5,000 characters are read and saved, up to the end of a sentence. The app says so.

## Hearing a text

The headphones above the text open the player, a row below it, and close it. It starts with the sentence of the tapped word, or else with the first
word on the screen, marks what is read with the band of a selected sentence and keeps it in view. A tap on a word pauses it and opens the details; closing them brings the player back. If the word is in another sentence,
the player goes on from there.

- **Parts** reads each part of a sentence, each with a pause as long as the part took, and then the whole sentence. The parts are those of AI if the
  sentence is explained, with short ones joined. Otherwise the app cuts at punctuation and between groups of words.
- **Slow** reads at 60% of the speed.
- **After a sentence,** a menu with one choice says what happens:
  - **Go on** reads the next one after a quarter of a second. **Wait** first gives time to repeat it: as long as it took and 0.7 seconds.
  - **Stop** waits for the user. The large button and the right arrow then read the next sentence, and the left button reads this one again instead of the one before.
  - **Repeat** reads the same sentence again, after one and a half times as long as it took and a second, until something else is chosen.

- **Hide the text until I tap it,** in the same menu, trains the ear: while the player is open, each word is a gray field, and only punctuation stays. A tap
  on a sentence shows it without stopping the voice, and the next tap opens a word. Closing the player shows the text again.

All of these are remembered on the device.

With a [keyboard](keyboard.md), Space plays and pauses, E shows or hides the sentence, and Q and W or the arrows go from sentence to sentence, or from word to word while the details of one are open.

## Practicing a text

Below a text of which AI has explained enough sentences, "Practice the text" starts a round of three to eight questions, made by the app without asking AI again. It changes neither
the schedule nor the history, and nothing about it is stored.

- **Build what you hear:** a sentence is read aloud, also slowly, and its parts are put in order by tapping or dragging. Only sentences with three to eight parts.
- **Which word is missing?** The translation is shown and four words of the text to choose from, those of the same part of speech first. A word that the user does not know well is asked
  before others; the most frequent words and those with the same meaning are not used. Without a Chinese voice, all questions are of this kind.
- Both come in turns, each sentence once, in the order of the text. The answer shows the sentence in its parts with the translation, and the end lists the sentences that were missed.

## Help for a whole text

A [text by AI](#texts-written-by-ai) comes with help for each sentence and its less known words, in the same answer. For any other text, "Prepare with AI"
above the text or the list of words asks for it. This sends the text and which of its words are new or being learned; the line beside the button says so. Texts of
more than about 700 characters are sent in several parts, three at a time. What arrives is shown and saved at once. If something is missing, after a failure or a change
of the text, the button offers only the sentences without help. "Prepare again with AI" is in the menu.

- **Sentences** get what [explaining](#explaining-a-sentence) one gives, and only if useful a note on tone or on who is meant, the reading of characters that are easily read
  wrong, and a version in easier Chinese. After a tap on "Sentence", this version is shown first; the English is one tap further.
- **Words** that are new or being learned get, only if useful, their meaning in this text, their literal parts such as "fire + vehicle", how they are used, and a word that is easily confused with them.
  It is in the details of the word and on its card in the list.
- **The list of words** then starts with the key words, without which the text cannot be understood. After them comes the grammar of the text that is new or in learning, each point once and in the order of the text.
  A tap opens the point, and its state can be changed there. One marked as known stays until the list is opened again, so that this can be taken back. Patterns outside the catalogue show what they do in the text. Names of people and
  places are at the end, with who or what they are.
- **Grammar** that AI found has a small square above its words in the text: filled for points in learning, hollow for new ones and for patterns outside the [catalogue](grammar.md#grammar). Known points have no
  mark. "Mark grammar in learning" and "Mark new grammar" in the menu turn each off. The details of a marked word start with its grammar.
- **Special meanings** have a small diamond: words that are not known and mean something here that the dictionary does not say, and idioms, figurative words and fixed combinations, also of
  known words, at their first word. The details of each of their words say what they mean. "Mark new and learning" turns the diamond off too.
- **Keeping.** It is saved with the text for this user only and is part of a backup. A change of the text deletes only what belongs to words and sentences that are gone.

## Explaining a sentence

The row above a tapped word has buttons for its sentence, which is marked in the text: to hear it, to copy it, and "Sentence" to have it explained by DeepSeek. Only the sentence is sent, with the patterns of the grammar points that it could contain. The easiest and obvious ones, such as 吗 or 因为, are left out.

- **Answer.** A translation, and the sentence in parts such as 放在桌子上, each with its meaning here below it. Then, only if there is
  something worth knowing, up to two grammar patterns and up to three idioms or figurative words. A simple sentence has none.
  The words in the parts have pinyin from the dictionary, not from AI, and open their card. Once it is there, "Sentence" has an arrow instead of the sparkles and only folds it in and out. It is folded for each word that is tapped, and in the list of words to
  prepare sentences have no translation, so that looking up a word never gives the sentence away.
  Its words open their card if the text has them as an entry, and a grammar pattern opens its [grammar point](grammar.md#grammar) if AI named one that has a text.
  Explanations from before 2026-12-28 have no parts until they are asked for again.
- **Keeping.** It is saved with the text, for this user only, and can be deleted or asked for again. An edit that
  changes the sentence deletes it, as does deleting the text or replacing the text of the day. For a text that is not saved, it is kept
  until the app is closed, and saved if the text is saved before that.
- **Sentences that AI took together,** such as a whole quote in the help for a text, count as one here and in the player.
- **Limit.** More than 300 characters without the end of a sentence cannot be explained.

## Texts written by AI

"Write" in the list of texts asks DeepSeek for a text made from the user's words. It is saved like any other text and has
the robot icon in the list and above the text, also after the user changed it.

- **Choices.** One of 16 kinds, from story and dialogue to diary, news or joke; about 50 to 800 characters; the amount of words being learned and
  of new words; [grammar points](grammar.md#grammar); and an optional topic. The defaults are a story of 150 characters with some words being
  learned, few new ones and suggested grammar. The last choices are stored with the account, except the topic and the user's own choice of points.
- **Amounts** are none, few, some or many. The number follows the length and is shown: "some" words being learned are 2 of 50 characters,
  5 of 150 and 18 of 800. The table is in [text-wishes.ts](../../src/lib/reader/text-wishes.ts).
- **Grammar** has four ways:
  - **Suggested:** points in learning, first those missed in the last practice, then those not practiced yet, then those practiced longest ago.
    Up to 100 characters get one, up to 300 two, longer texts three. "Others" shows the next ones. Without points in learning, it is the "Next for you" of the grammar screen.
  - **AI decides:** the first 12 of these points are sent, and AI uses those that fit the text.
  - **My choice:** up to three. Four points in learning can be tapped directly; "More" opens all, with a search. "Write a text" at the examples of a
    grammar point opens the form with this point chosen, which does not change the stored choice.
  - **None.**
- **Words being learned** come from the least known, those forgotten at least twice, those reviewed within 12 hours before the last
  answer, or those with any of the chosen tags. They are drawn from three times as many, so that texts differ. Words excluded from review
  are left out. If none fits, the app says so before asking AI.
- **What is sent.** The choices, the topic, the patterns of the grammar points, up to 150 random known words, the chosen words with pinyin and meaning, a rough level
  and up to ten [suggested words](dictionary.md#suggested-words) as hints for new ones. The form says so.
- **Result.** The numbers are wishes: AI may use other words, or some only once. The app does not check them against the wishes or ask again; the text shows
  what is known, being learned and new, as every text does.
- **Conditions.** The user needs a key, 30 known words and room for another text. This is checked before anything is paid for.
- **Help.** The answer also has the [help for the whole text](#help-for-a-whole-text). If parts of it are unusable or cut off, the text is kept and the rest can be asked for with a tap.
- **Waiting.** The user can go on. The text opens by itself only if the form is still open; otherwise it is in the list, and on other
  screens a message says so. A text that could not be saved can be saved again until the app is closed.
- **Text of the day.** The first entry of the list writes one with the last choices and any topic. After "My choice", it has no wished grammar. If no word fits the choice of words, it takes the least
  known. It does not count toward the 500. From the next day on, another one can be written, which replaces it. "Keep" makes it a normal text.

## Words the user knows already

"I know it" in the reader, the suggestions and an import adds the word to the library as if its first review had
just been answered with Good. With the usual skills, that is Read; Speak and Listen follow the next day. The word counts as
known at once, although its bars still say Shaky, until an answer is rated Again or the word is reset or removed.
A word that is in the library already keeps its schedule.

Tapping "I know it" again in the reader, or "Undo" in the suggestions, takes it back. That also removes the card, unless
it was reviewed or got a note or tag since.
