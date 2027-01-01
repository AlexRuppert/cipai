# Decisions

| Date | Decision |
| --- | --- |
| 2026-12-23 | Cipai is for the owner and a few friends, not a public product. |
| 2026-12-23 | A review shows one prompt and rates all answers that share it. |
| 2026-12-23 | Ratings are Again, Good and Easy. |
| 2026-12-23 | Listen uses audio, with pinyin as a setting or fallback. |
| 2026-12-23 | Sessions contain due prompts, then optionally the next one to two days. |
| 2026-12-23 | AI entries are shared and marked as AI. |
| 2026-12-23 | Users can remove cards, toggle skills per card and filter by tag. |
| 2026-12-23 | Rating an answer updates its schedule even if it was not due. |
| 2026-12-23 | Review sessions can optionally be limited to tags; all cards is the default. |
| 2026-12-23 | Any user may correct AI entries. Only the owner, through the CLI, deletes entries or changes the original dictionary. |
| 2026-12-23 | Deletion is only for AI and custom entries. Seeding brings back missing original entries. |
| 2026-12-23 | Deletion must leave no broken references or leftover data. |
| 2026-12-23 | Deleting an entry in use retires it, so flashcards and segments keep working. Its Hanzi and pinyin can be used to find and restore it. |
| 2026-12-23 | Corrections can change definitions, example and measure word, not Hanzi or pinyin. |
| 2026-12-23 | Seeding never overwrites AI, custom or corrected entries. |
| 2026-12-23 | The main platform is the installed web app on iOS, so features must work in Safari. |
| 2026-12-23 | Only the latest iOS version is supported. |
| 2026-12-23 | Reviews are scheduled with the FSRS-7 model. |
| 2026-12-23 | A session takes about five minutes by default; the length is a user setting. |
| 2026-12-23 | Account settings are stored as JSON with defaults, so a new one needs no migration. |
| 2026-12-23 | Tools that skip time may run in production, for every account, while it serves as extended testing. |
| 2026-12-23 | New words get a first look without a rating, unless the user already knows them, and are asked again in the same session. |
| 2026-12-23 | A new word starts with Read; Speak and Listen follow once Read is learned. |
| 2026-12-23 | Every answer rated Again comes back in the same session, also for older words. |
| 2026-12-23 | A first Easy waits 14 days and otherwise counts as Good, overriding FSRS. To be reviewed after real use. |
| 2026-12-23 | No interval is longer than 360 days. |
| 2026-12-23 | Ratings show their interval, and Easy is visibly the rare choice. |
| 2026-12-23 | The last answer of a session can be undone. |
| 2026-12-23 | Users choose a retention of 90%, 93% or 95%. 93% is the default and replaces the fixed 90%, whose gaps felt too long. |
| 2026-12-23 | The app is always dark; there is no light mode. |
| 2026-12-23 | Users can reset a word, after a confirmation. |
| 2026-12-23 | Adding a word opens the tag selection directly; tags stay optional. |
| 2026-12-23 | The empty search screen shows the last 10 searches, kept on the device. |
| 2026-12-23 | Library cards show at a glance how well each direction is known, without opening anything. Reset and Remove are in a menu. |
| 2026-12-23 | The scheduled view is grouped by day and can be searched like the whole library. |
| 2026-12-23 | Ratings appear only with the answer, and the last rating moves on without a further tap. |
| 2026-12-23 | Listen prompts play by themselves. |
| 2026-12-23 | The next card does not wait for saving; a card that could not be saved comes back. |
| 2026-12-23 | A finished session lists the forgotten words. |
| 2026-12-23 | Search normalizes pinyin like stored entries; `u` does not match ü. |
| 2026-12-24 | Sessions were too long in real use: they have fewer prompts, and repetitions replace prompts not shown yet. |
| 2026-12-24 | A forgotten word is repeated until it is right, but the user can skip the repetition. |
| 2026-12-24 | A session may ask the same word in several skills. |
| 2026-12-24 | "I know it" adds the word to the library with a first review rated Good, instead of only remembering it. Not Easy, so that a wrong claim is noticed soon. |
| 2026-12-24 | Users can keep up to 50 texts to read, stored in their account. |
| 2026-12-24 | The reader reads a tapped word aloud, which can be turned off. |
| 2026-12-24 | The reader marks new words and those being learned with two dark backgrounds. Known words have no mark; fading them was hard to tell apart. |
| 2026-12-24 | The reader starts with the list of texts, and returns to the open text from other screens. The list shows the known share, a rough level and the date added, and can be filtered by them. |
| 2026-12-24 | The footer has a button for each main screen that fits: search, library, review and reader, in this order. What does not fit is in More. |
| 2026-12-24 | Surprises in the bamboo picture of the statistics appear by luck, more likely with more known words. They are not rewards to unlock. |
| 2026-12-24 | No button rates all answers at once: it invites dishonest ratings and loses the detail per direction. Space rates nothing either; it only shows the answer and confirms. |
| 2026-12-24 | Ratings are a quarter circle in the corner of the thumb, with one ring per answer and icons instead of words. Wide screens have rectangular panels. Left-handed use is a setting. |
| 2026-12-24 | The user chooses whether the last rating moves on by itself (default) or a button confirms. |
| 2026-12-24 | Tags to filter by are searched in the tag picker, not listed as a row of chips. Wherever words are filtered by tags, the user chooses between any and all of them. |
| 2026-12-24 | The HSK level is a property of the dictionary entry with its own filter in the library and for sessions, never a tag. The test library has no HSK tags. |
| 2026-12-24 | The last deletion of tags, and the last removal of a tag from a word, can be undone. Only the last one. |
| 2026-12-24 | The words to add on the card of a character prefer low HSK levels, and within them frequent words. |
| 2026-12-24 | A character is known if one word with it is known, in any one reading. |
| 2026-12-24 | Character training is done in rounds without a schedule, and its results stay on the device (in the account since 2026-12-27). It mixes recalling, filling a gap and telling lookalikes apart. |
| 2026-12-24 | The reader, in the text and in the details of a word, and the answer of a new word in a review point out characters known with another reading. Search does not. |
| 2026-12-24 | Character training starts at once, without a start screen. Each question says why it was picked. The user influences the choice by group, by asking for a character soon and by leaving characters out, not by how common characters are. |
| 2026-12-24 | Tone training is influenced in the same way, by tone or pair of tones. It keeps its start screen, mixes small groups with other tones, and gives the reason only with the answer, so that listening is still needed. |
| 2026-12-24 | Tones are chosen like ratings: a quarter circle in the corner of the thumb on phones, rectangles on wide screens. |
| 2026-12-25 | Ratings and tones use one quarter circle. It lies far enough from the corner that the thumb need not curl, and its rings continue down to the screen edge, with the labels there so that they take no room from the buttons. |
| 2026-12-25 | Tapping a word or sentence reads it aloud, besides opening the details of the tapped character. A setting, on by default, turns it off. |
| 2026-12-25 | Words can be excluded from review completely: on the card, for many at once, during a review and when adding one. This replaces the rule that one skill always stays on. |
| 2026-12-25 | An excluded word keeps its last level and still counts as known. If it was never reviewed, it does not count as new. |
| 2026-12-25 | A word that is included again gets the skills for new words, not those it had before. |
| 2026-12-25 | AI explains and creates material, besides searching. Practice with feedback and open conversation are left out for now. |
| 2026-12-25 | AI is called only on a tap, through fixed actions where the word is shown, without free questions. |
| 2026-12-25 | Each user keeps bringing their own AI key, stored on the device. Without one, the actions stay visible and lead to the settings. |
| 2026-12-25 | Known and learning words and tags may be sent to the AI provider, but never names, account data, notes or saved texts. |
| 2026-12-25 | AI answers about shared entries are saved for everyone; those that use personal data stay private and cannot be shared. |
| 2026-12-25 | Any user may delete a shared AI answer or have it generated again. |
| 2026-12-25 | Created material uses mostly words the user knows or is learning, and the app checks that itself. |
| 2026-12-25 | In a review, AI is available only once the answer is shown, and never affects ratings. |
| 2026-12-25 | AI answers appear in place without blocking the app, and are finished and saved even if the user moves on. |
| 2026-12-25 | AI explanations are in English. |
| 2026-12-25 | Pinyin in AI material comes from the AI, which is good enough. |
| 2026-12-25 | AI features keep requests and answers as small as possible to save cost. |
| 2026-12-25 | AI may fill in a missing example or measure word in the shared entry, whose source then becomes AI. |
| 2026-12-25 | Words to compare are selected on cards or taken from an explanation. Comparisons are not saved for now. |
| 2026-12-25 | AI answers are short and say nothing twice. A comparison names the difference in one line; details belong to the single words. |
| 2026-12-25 | An explanation has no example or Chinese sentence of its own: the example belongs to the entry and is shown there only. |
| 2026-12-25 | What AI wrote is marked with the robot icon alone, without the label "AI". |
| 2026-12-25 | An example written for a comparison is added to an entry that has none, so that it is not asked for again. |
| 2026-12-25 | AI suggests memory aids in the form of the private note, as a marked line of its own that never replaces the user's text and is kept only on saving. The user may edit it. |
| 2026-12-25 | Memory aids are one short sentence with a picture in words, fitted to known characters and a rough level. |
| 2026-12-25 | Reviews still offer a note only for words forgotten at least twice, also with memory aids from AI. |
| 2026-12-25 | Memory aids for single characters are made from their parts, without anything about the user, and are shared: one for each reading, shown on the card of the character. |
| 2026-12-25 | Characters without two real parts get no memory aid. |
| 2026-12-25 | A single sentence of a saved text may be sent to AI, but only when the user triggers it and it is obvious that it is sent. This relaxes the rule that saved texts are never sent. |
| 2026-12-25 | Users can keep up to 500 texts instead of 50. Filters, sorting and selecting several are enough to manage them; there are no tags or folders. |
| 2026-12-25 | AI texts use mostly known words. How many learning words and related new words they have can be set, with sensible defaults. |
| 2026-12-25 | AI texts are saved at once and clearly marked. AI chooses the new words, with hints from the app. They have no translation for now. |
| 2026-12-25 | The topic of an AI text can be typed. Having no free fields was a simplification, not a ban. |
| 2026-12-25 | The text of the day is temporary: the next one replaces it unless the user keeps it. It is written on a tap. |
| 2026-12-25 | Words that were never added, such as 的, count as new in AI texts as in all others. |
| 2026-12-25 | A button at the end of a text marks it as finished, which can be taken back. |
| 2026-12-25 | Tones can be practiced by speaking too, with a switch between hearing and speaking and separate progress. It is fine if this does not work on the iPhone. |
| 2026-12-25 | Spoken tones are checked by pitch or by speech recognition, as the user chooses. Without speech recognition, pitch is used. |
| 2026-12-25 | The app alone judges spoken tones. The best of the first two attempts counts; further ones are practice. |
| 2026-12-25 | How strictly the pitch of spoken tones is checked is a setting, so that it can be tried with real voices. |
| 2026-12-25 | The reader explains the sentence around a tapped word on a tap, in the details of the word. The answers are saved in the account, privately with the text. |
| 2026-12-25 | Practice compares the asked word with all words shown as easy to mix up, by one button and in one request. |
| 2026-12-25 | The card of a character shows its word family: the core meaning in one line, folding out to the words with their literal sense. |
| 2026-12-25 | AI picks the words of a family itself, with hints to choose common ones, instead of getting a list from the app. |
| 2026-12-25 | Loading a backup adds what is missing and never deletes. For a word in both, the later answer decides for each direction. |
| 2026-12-25 | A backup includes the character and tone training, but no settings. |
| 2026-12-25 | A backup is a ZIP file with readable, versioned JSON. Every older version stays loadable, as far as possible: damaged parts are skipped, not fatal. |
| 2026-12-25 | "Explain" is not offered in reviews. |
| 2026-12-25 | iOS may refuse speech recognition in the installed app. This is accepted: the app says so and suggests the browser. |
| 2026-12-25 | The AI key stays on the device when someone else signs in. The settings say so next to the key. |
| 2026-12-25 | Messages never cover the main buttons of a review or training; they appear above them. |
| 2026-12-25 | Examples by AI are shared with the dictionary entry, for any word, in the library or not. There are no private examples fitted to one user. |
| 2026-12-25 | AI explains the example sentence of any entry on a tap. The answer is shared with the entry. |
| 2026-12-25 | Users keep private lists of words, with up to two levels: list and section. They are groupings like tags; everything that is learned is in the library. |
| 2026-12-25 | There are no built-in HSK lists for now. The HSK level of an entry stays separate from lists. |
| 2026-12-25 | Words of a list wait there until the user adds them. A list has only the words; details come from the dictionary, or from AI if it lacks them. |
| 2026-12-25 | One button looks up all missing words of a list with AI. These entries are saved without a flashcard. |
| 2026-12-25 | Lists can be used to filter the library and to limit sessions, are offered when adding a word, and are part of a backup. |
| 2026-12-26 | AI suggests tags on a tap, in the tag selection of a word. Added words are not tagged by themselves. |
| 2026-12-26 | Tags by AI for many words are reviewed by tag and then saved at once. The search can be limited to chosen tags. |
| 2026-12-26 | AI prefers existing tags. New ones are few and broad, marked as new, and can be rejected. |
| 2026-12-26 | Grammar becomes a fixed catalogue of points that sentences and words link to, not a course and not flashcards. Understanding comes first, building sentences later. |
| 2026-12-26 | Grammar is practiced in rounds without due dates. |
| 2026-12-26 | The grammar catalogue has our own structure, based on a public-domain list and compared with the HSK list. The Chinese Grammar Wiki is linked at most. |
| 2026-12-26 | DeepSeek writes the grammar texts once, and they come with the app. Scripts and a second AI model check them, because no user can. |
| 2026-12-27 | "Watch out" shows only what the explanation does not say already, and is left out if there is nothing. Very basic words never count as missing for grammar. |
| 2026-12-27 | Claude writes the remaining grammar texts, not DeepSeek: all its drafts for HSK 1 had to be corrected, so they were paid for twice. |
| 2026-12-27 | Grammar has its own search; the dictionary search finds words only. |
| 2026-12-27 | The user marks grammar points as learning or known, also a whole HSK level at once. One new point is suggested on the grammar list. |
| 2026-12-27 | Nothing scrolls sideways: chips wrap, and long choices open a vertical menu, even if that takes a tap more. Headings stand out by color and font, not by a shade of gray. |
| 2026-12-27 | After good results in grammar practice on two different days, the app offers to mark the point as known. The user always decides. |
| 2026-12-27 | Actions such as "New text" or "Filter" are buttons and never look like a filter that is on or off. |
| 2026-12-27 | Ordering in grammar practice has parts that do not belong, so that it is not solved by leftovers. Parts can be dragged as well as tapped. |
| 2026-12-27 | An explained sentence always shows its parts with their meaning. Grammar and words are added only if they are special or interesting, never basics. |
| 2026-12-27 | A text by AI can use several chosen grammar points. It can be started from a grammar point too, which leads to the reader, because all texts belong there. |
| 2026-12-27 | How prominent an action is follows how often it is used: "Practice" is the main button of the grammar screen, "I know a level" is in its menu. |
| 2026-12-27 | AI writes sentences from the user's words for grammar practice, at most ten for each point. They are saved for the user, can be deleted, and count like the examples of the app. |
| 2026-12-27 | Grammar practice has more fixed sentences than the four examples a point shows, but only where they add something. |
| 2026-12-27 | Mixed practice: AI writes rounds of gaps, riddles, similar words and absurd sentences about the least known words. The app checks the answers, and no schedule changes. |
| 2026-12-27 | The last rounds of mixed practice stay on the device and can be repeated for free. They are not saved with the account. |
| 2026-12-27 | Mixed practice is in the More menu and is offered at the end of a review once nothing is due. |
| 2026-12-27 | Search keeps its text and results, including answers of AI, while the user looks at another screen. |
| 2026-12-27 | A new reader text or topic that was typed but not used yet survives a change of screen. |
| 2026-12-27 | Leaving a review returns to the screen from which it was started, not always to the library. |
| 2026-12-27 | Many words can be selected in the library, as short rows, for tags, lists, skills, AI tags, export, reset and removal. The same selection works for the words of a list and for tags. |
| 2026-12-27 | Reset and Remove are one step deeper than everyday actions, behind a divider, against wrong taps. They are confirmed but cannot be undone. |
| 2026-12-27 | "Tag with AI" is an everyday action of a card and of a selection, not hidden with rare ones. |
| 2026-12-27 | Tags can be merged into one of them. |
| 2026-12-27 | Results and choices of the character, tone and grammar training belong to the account, not to the device. |
| 2026-12-27 | A login ends after 30 days without using the app, instead of seven. |
| 2026-12-27 | What was not saved, also paid answers of AI, may be lost when the app is closed. It is not kept on the device. |
| 2026-12-27 | Mixed practice also has a sentence to hear and build, the reply that fits in a chat, and a mini mystery as the end of a round. |
| 2026-12-27 | A tap on a tag shows its words in the library, where they can be reviewed or practiced. |
| 2026-12-27 | The library keeps its scroll position while the user looks at another screen, until the app is closed. |
| 2026-12-27 | Selecting several search results at once is not intended for now. |
| 2026-12-27 | Without a connection, the footer shows a small sign. Answers that wait are sent on any screen once it is back. |
| 2026-12-27 | Sessions were still slightly too long: they have about 10% fewer prompts. The lengths are 3, 5, 8, 10 and 15 minutes. |
| 2026-12-27 | The length can be changed for one session at its start, with one tap. |
| 2026-12-27 | Well-known words are a choice at the end of sessions of eight minutes or more, never added by themselves. They count for the schedule. |
| 2026-12-27 | HSK 1 to 4 are offered as ready-made lists, in sections of about 25 words by frequency instead of by topic. A tap makes a normal list of the user. This replaces the decision against built-in HSK lists. |
| 2026-12-27 | In mixed practice and grammar practice, pinyin and tone colors can be switched at any time, as in the reader. Reviews and the training of characters and tones stay as they are, because these are the answer there. |
| 2026-12-27 | Before a round of mixed practice, the user can choose difficulty, words, formats, theme and length. Everything is chosen already, so one tap is enough. |
| 2026-12-27 | A harder round has longer sentences, richer grammar, up to two new words in a sentence and closer wrong answers. |
| 2026-12-27 | At every difficulty, a wrong answer in mixed practice is explained briefly, not only corrected. |
| 2026-12-27 | Wherever the app brings new words, they can be added to the library with one tap. |
| 2026-12-27 | Height on phones belongs to the content: one row of controls above the library, lists and texts. |
| 2026-12-27 | What is not done all the time, such as adding a note or excluding a word in a review, is in a menu with words instead of a row of icons. |
| 2026-12-27 | The library is compact by default: short rows that open with a tap and stay open until closed. They have no button to hear the word. |
| 2026-12-27 | Characters on review cards have about 75% of their former size, so that cards rarely scroll. |
| 2026-12-27 | Excluding a single word shows a message with "Undo", because the menu entry is easy to hit by accident. It is still not confirmed first. |
| 2026-12-28 | A new word is tried in small questions without a rating before it is rated for the first time, in the same session. They are the meaning, new characters and the tones; writing with a finger is left out. |
| 2026-12-28 | New words can also be learned in a round of their own, five at a time. It is in the More menu, at the end of a session and in the library. |
| 2026-12-28 | The first look shows the parts of new characters and the saved memory aid. AI is asked for one only on a tap. |
| 2026-12-28 | The menu of a review shows the history of the word, only after the answer and only to look at. |
| 2026-12-28 | Once the answer is shown, a button on review cards and after the tries of a new word opens the whole dictionary entry in place, including "Explain". This replaces the rule that "Explain" is not offered in reviews. |
| 2026-12-28 | Sentences with a translation look the same everywhere, as in grammar. Beside each, one menu copies it or searches it in the dictionary, because the browser cannot select its text. |
| 2026-12-28 | Searching a sentence lists its words directly, in the dictionary and together with the answer of AI. Whatever has an entry of its own, such as an idiom, is not split. |
| 2026-12-28 | For a text by AI, the user chooses few, some or many words instead of a number. The number follows the length, from 50 to 800 characters. |
| 2026-12-28 | The app suggests the grammar of a text by AI, from what is in learning. Leaving it to AI is one tap away. This replaces that a text has no grammar unless points are chosen. |
| 2026-12-28 | Texts by AI have more kinds: everyday texts, media and stories. Opinions and culture were left out. |
| 2026-12-29 | There is one Practice for older words, for any filter and in the order of the library, with small questions or show and judge. It never changes the schedule. A separate round for older words was preferred to mixing them into rounds of new words. |
| 2026-12-29 | New words are also asked by sound, from the meaning, as a gap in their example and by putting them together. A word still gets two to four questions. |
| 2026-12-29 | A new word with known characters starts with a guess, the first look names known words with the same character, and a round of new words ends its questions with matching pairs. Speaking the word was left out. |
| 2026-12-29 | Characters of unknown pinyin are looked up with the handwriting keyboard of the iPhone first. If that fails, the user draws them in the search and AI reads the drawing, as cheaply as possible. The pad stays open for the next character. |
| 2026-12-29 | The search has one line: the switch between dictionary and AI is beside the text, with icons only. A sentence has no "Ask AI" above its words, because the switch does the same. |
| 2026-12-29 | The grammar filters are one row of chips. Level and state open a sheet, which costs a tap more but leaves the height to the list. |
| 2026-12-29 | AI suggests about 20 words for a situation that the user describes, and more on a tap. It starts on the lists screen, nothing is chosen in advance, and nothing is stored unless words are added or kept as a list. Words that the dictionary lacks become shared entries only then. |
| 2026-12-29 | "Explain" also picks the two or three meanings to learn first. They come first everywhere, also in the question of a Speak review, with the others one tap away. Without an explanation, the first five meanings are shown. |
| 2026-12-29 | Parts of characters support the words and do not replace their order. Learning all parts first was rejected: HSK 1 alone would need about 160 shapes that are no characters of HSK 1. |
| 2026-12-29 | The first look at a new character names the part for the meaning and the one for the sound, and up to three known characters that share one. A part that no longer sounds alike is not called a hint. |
| 2026-12-29 | Character training also asks for the sound of a character from a known one with the same part. |
| 2026-12-29 | About 40 common parts can be learned in short rounds, optional and only offered on the Characters screen. Parts that explain little today, such as 彳 and 寸, are left out. |
| 2026-12-29 | Each screen has one soft color, for its icon in the footer and in More, its title and its headings, so that color also says where one is. Main buttons stay the same everywhere, and violet stays for AI. Rejected: a color for each section, and color only in the footer. |
| 2026-12-29 | More is a grid with three entries in a row, in the groups Words, Train and My learning, so that all of it is visible on an iPhone without scrolling. Rejected: a Train tab instead of the Reader, and a shorter list with a tap more for practice and account. |
| 2026-12-29 | Practice in More is named by its words: "New words" and "Known words". Mixed practice is now called "AI exercises", because its name did not say how it differs. |
| 2026-12-29 | The start screen of the tone training shows only the progress and one button. Groups and the way of checking the voice are in its options, although that is a tap more, and explanations disappear after ten answers. Rejected: groups on the start screen, and a start screen without the table. |
| 2026-12-29 | A saved text may be sent to AI as a whole, but only on a tap that says so. One request for all help costs less than many small ones. This relaxes the rule that only single sentences are sent. |
| 2026-12-29 | Texts by AI come with their help: translation, parts, grammar, notes on tone, easier Chinese, readings, key words, meaning in the text, literal parts, usage, words easily confused, and who is who. Rejected: an introduction, questions about the text, topics of words, opposites, hints to guess, labels for style, and a rating of which new words are worth learning, because AI said yes to nearly all. |
| 2026-12-29 | The translation of a text is only shown on a tap, sentence by sentence. A switch for all of it was rejected. |
| 2026-12-29 | Words are prepared as a list with everything at a glance, which unfolds to cards one by one or all at once. Going through them card by card was rejected. |
| 2026-12-29 | Grammar in a text is found by AI and not by rules of the app. New points and those in learning are marked, and each can be hidden. |
| 2026-12-29 | The reader has a player for the whole text, with parts, a slow voice, time to repeat, and repeating a sentence. |
| 2026-12-29 | Looking up a word in the reader never shows the translation of its sentence, not even folded to one line. The sentence is marked in the text instead of repeated in the details, which have one row above the word. |
| 2026-12-29 | Grammar and special meanings have small marks above the word, like characters known with another reading. The legend shows what they mean on a tap. Rejected: frames around the words of a pattern, because they are too loud. |
| 2026-12-29 | The list of words to prepare before reading also has the grammar of the text that is new or in learning, so that there is one place for both. |
| 2026-12-29 | AI may correct what the user writes in Chinese, without a score and without changing a schedule. This relaxes the decision against practice with feedback. It is for later; the ideas are in the roadmap. |
| 2026-12-29 | The app will remember which wrong answers the user chose and practice these mix-ups. |
| 2026-12-29 | No social features, and still no streaks, points or rankings. Also rejected: a story in chapters, the known share of a text then and now, and a weekly letter. |
| 2026-12-29 | A pair is a mix-up once it was confused at least twice, also if the two look or sound alike. It is solved after telling them apart on two different days. |
| 2026-12-29 | Mixed-up tones are practiced only in the tone training. Rejected: asking in a review what a word was mixed up with, because it is hard to suggest the right words. |
| 2026-12-29 | Mix-ups come first among the wrong answers in practice and as duels in AI exercises. A round "Untangle" for words and characters follows later, in More and at the end of a session, only while there are pairs. |
| 2026-12-29 | An open text in the reader hides the footer, as a review does. The arrow above the text leads back to the list, which has it. |
| 2026-12-29 | What the player does after a sentence is one choice in a menu: go on, wait, stop or repeat. All its controls are in one row. Rejected: a second row with all choices visible, and a sheet for all options. |
| 2026-12-29 | When the player stops after each sentence, the large button reads the next one and the button for the sentence before reads this one again. An earlier sentence is reached by tapping it. |
| 2026-12-29 | Mix-ups have a screen of their own in More, which lists the pairs before the round "Untangle" exists. Rejected: a line on the card of each word. They are part of a backup, like other training results. |
| 2026-12-29 | "Untangle" is about one pair. The screen "Mix-ups" has a large button for the pair that needs it most, and a small one on each pair, although that leaves less room for the words. |
| 2026-12-29 | A natural voice, the open model Kokoro, runs in the browser after one download. Rejected: cloud voices (an account, costs, and texts sent away), the unofficial voices of Edge (against the terms of Microsoft), sounds created in advance for the whole dictionary (not worth it), and the graphics chip (crashes on the iPhone). |
| 2026-12-29 | The voice is chosen on each device and for the reader, sentences, reviews and words separately. The first download turned it on in the reader only, until the row below. Training tones keeps the voice of the device: in a check, the natural voices spoke 58 to 79% of 57 words with clear tones, two voices of Windows 86 to 89%. |
| 2026-12-29 | The download of the voice is offered in the settings, in the help about voices, and once as a hint on an iPhone. If files are missing later, the app asks instead of loading them by itself. |
| 2026-12-29 | "Natural if available" is chosen from the start for the reader and example sentences, instead of only the reader after the download. It says that the device reads otherwise, so choosing it does not start a download. The settings show all voices in one place, that of the device first. |
| 2026-12-29 | The settings have a bar that opens a list of their parts, like the chapters of the grammar. |
| 2026-12-29 | A word tapped in the reader, and its card, follow the choice for single words, not that for the reader: the natural voice says some words badly. The settings warn about it. |
| 2026-12-29 | On a computer, holding or tapping Alt shows the keys on their buttons, instead of showing them always or explaining them once. Alt with a digit opens the main screens. |
| 2026-12-30 | Only tapping Alt shows the keys, no longer holding it, because Alt with Space or an arrow belongs to Windows and the browser. Frequent keys are pressed alone and with one hand: in the reader Space, Q and W. |
| 2026-12-30 | Missions: a role-play with a goal after the words for a situation, so AI now corrects what the user says there. The user chooses one of three goals, and typing or microphone. The microphone is a trial that may be removed. Help is an English hint, not a Chinese answer. The last five stay on the device. |
| 2026-12-30 | The dictionary is made from a newer edition of CC-CEDICT, because its texts were from 2019. Words that the new edition lacks are removed, unless someone uses them. |
| 2026-12-30 | A new edition also renews entries to which AI only added something, so that old errors do not stay in them. What AI added and people corrected stays. Before, these entries were never changed. |
| 2026-12-30 | Official HSK words show their level, all others an estimate with "≈". Rejected: only official levels, and a rough number for every word that looks official, as before. |
| 2026-12-30 | A level in the filters finds the official words, and a chip "≈" adds the estimated ones. Rejected: always both, or never the estimated ones. |
| 2026-12-30 | For the official words of all HSK levels, the most important meanings are chosen by hand and only put first. Five are shown as before. Rejected: showing only the chosen ones, as after "Explain". |
| 2026-12-30 | Where the dictionary lacks the usual meaning of an official word, such as 夫人 "wife", it is added by hand. The existing meanings are still never rewritten. Before, the app only chose among them. |
| 2026-12-30 | Words of HSK 1 to 4 get an example sentence that comes with the app, written by Claude like the grammar. It has no robot and is corrected in the app's data, not by users. Examples by AI or a person stay. |
| 2026-12-30 | If a search finds nothing, the app searches the most likely text instead and says so in one line. It never corrects a text that finds something. |
| 2026-12-30 | Suggested words follow the user's level: what is easier than that and not in the syllabus, such as 这个, comes later. Nothing is left out for it. |
| 2026-12-30 | Cards show the part of speech where the syllabus names it and for idioms, as small words in the existing last line. |
| 2026-12-30 | A review works without a connection, with the 100 words due next. They are loaded by themselves; there is no button to prepare it. The hint is one line, and the server decides about each answer later. *By Claude while the user was away.* |
| 2026-12-30 | The player of the reader can hide the text until a tap. It is a choice in its menu, off at first, not a mode of its own: listening first is a way to read, not another exercise. *By Claude while the user was away.* |
| 2026-12-30 | Similar sounds and numbers are trained on one screen, "Listening", apart from the tones but built like them. Sounds are asked with two real words, spoken by the device, without recordings. *By Claude while the user was away.* |
| 2026-12-30 | Numbers by ear are typed on digits of the app, not chosen. The kind of number is shown before, as one knows in a shop that a price comes. *By Claude while the user was away.* |
| 2026-12-30 | After reading, a text that AI prepared can be practiced in a short round: build a sentence by ear, or fill a gap. The button is at the end of the text, not a step that everyone passes. Nothing is stored, as the text itself is the material. *By Claude while the user was away.* |
| 2026-12-31 | A listening round for walking has due and recently learned words, each with a silence, the English meaning and an example sentence. It changes no schedule; a button of the headphones marks hard words for later. |
| 2026-12-31 | A round for walking needs the natural voice and is created with one tap before leaving, which may take some minutes. |
| 2026-12-31 | In a round for walking, "back" repeats a word and marks it as hard, and English is spoken by the voice Maple. |
| 2026-12-31 | A round for walking has 10, 20, 30 or 40 words. Marked words are listed, can be practiced with one tap without changing the schedule, and stay until the user removes them. |
| 2027-01-01 | Waiting for the sounds of a round for walking is unacceptable, even for 10 words. It starts at once, and the rest is created while it is heard. This replaces the creation before leaving. |
| 2027-01-01 | The user chooses between mixed, recent, hard and problem words for a walk. Words with problems are preferred. The words are not shown before the round, which would spoil it, but in a summary at its end. |
| 2027-01-01 | A walk can also have a saved text: each sentence, a silence, and its translation, or the sentence again without one. "Back" repeats a sentence, and the summary lists it with a link to the reader; it is not kept. |
| 2027-01-01 | The text for a walk is chosen in the list of the reader with its search, not in a menu, with the text read last on top. Which one that is stays on the device and is not stored in the database. |
| 2027-01-01 | Texts that lack translations for a walk are marked, and the user is offered to let AI add them there. |
| 2027-01-01 | While the sounds of a walk are created, a bar shows the progress. A round that was just finished can be repeated at once from sounds kept on the device. |
| 2027-01-01 | The progress bar of a walk can be moved, as in a video player, to begin in the middle or to hear a part again. |
| 2027-01-01 | The bar of a walk is moved only in the app. The locked screen keeps its buttons back, pause and next as they are. |
| 2027-01-01 | The listening training can use the natural voice, off at first, and the voice can be changed during a round without changing it elsewhere. This reverses the rule that it always uses the device; tones still do. |
| 2027-01-01 | Sounds and numbers can also be spoken: in rounds with progress of their own, and sounds also right after an answer without changing the result. Only with speech recognition, without judging oneself. |
| 2027-01-01 | When a sound is spoken, the user can have its tones checked too. Off at first. |
| 2027-01-01 | Large numbers are not only round ones: some have a digit in every place, such as 187,223. |
| 2027-01-01 | After a mistyped number, the digits that were wrong are marked instead of the whole number. |
| 2027-01-01 | Measure words are practiced inside the grammar, from its screen and from the point "Counting things". Rejected: a tile of their own in More, and questions among the known words. |
| 2027-01-01 | Progress is kept for each measure word, not for each noun. |
| 2027-01-01 | 个 is offered as an answer and counts as wrong where another measure word is usual, but never where it is fine too. Rejected: asking again, and not offering it. |
| 2027-01-01 | Most questions ask for the measure word of a noun, about a third for the noun. Rejected: judging oneself without choices. |

Add a row when a product decision is made or reversed, and update the rules
in [concepts](../concepts.md) or [AI](ai.md) to match.
