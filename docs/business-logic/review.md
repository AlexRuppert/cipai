# Review

Each flashcard has five FSRS-7 directions: Hanzi to meaning,
Hanzi to pinyin, meaning to Hanzi, meaning to pinyin, and pinyin to meaning. Each
has its own schedule, which aims for the retention the user chose (93% by default). They are active
unless their skill is [turned off](library.md#skills-that-are-turned-off).

A prompt (Read, Speak or Listen) is due when at least one of its answers is. A session
takes as many as fit in the chosen length, five minutes by default, assuming 17
seconds each: 18 prompts. The lengths are 3, 5, 8, 10 and 15 minutes. Above the button of the first card, one tap changes the length of
this session only, using what is loaded; the row is there until the first answer is shown, and only if more is due than fits in three
minutes. If not all fit, reviews are taken before new prompts. Those
taken are asked longest due first.
A new word counts as five prompts, so a session of five minutes starts at most three. Every card gets its first prompt before any card gets its second, because
the answers of one prompt give away the next. The end screen shows how many words were
reviewed, lists those forgotten at least once, tells how many prompts are still due and
offers another session or, if there are none, the next two days. What is due
follows the server's clock, not that of the device. If loading fails and
nothing is [kept for later](#without-a-connection), it says so, offers to try again, and tries by itself when the connection or the user returns. When
the app is opened again after midnight or half an hour or more, a session not started yet and the end
screen are loaded again, and so is the library; a session in progress stays as it is.

A word never reviewed before also shows with its answer which of its characters the user
[knows with another reading](reading.md#reading-a-text).

A word never reviewed in any direction is introduced first: the user sees the Hanzi and
chooses "Show me", which reveals the answer and reads it aloud, or "I know this". Known words are asked at
once, others are [tried](#getting-to-know-a-new-word) first. Nothing
about the first look and the tries is saved, so it appears again if the session is left before the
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

Read shows Hanzi and Speak shows the definitions, of a long entry only the [most important](dictionary.md#explaining-and-comparing-words); a tap on "more" shows the others, not the answer. Listen plays the word at once
and has a button to repeat it; it shows pinyin instead if that is chosen in settings or
the device has no Chinese voice. The browser may block the sound until the first tap.

"Show answer" or a tap on the card reveals the answer, and only then the ratings appear.
The user rates (Again, Good or Easy) every active answer that shares the prompt,
including those not due yet, each in its own ring of a quarter circle in the bottom right corner, or
bottom left with the left-handed setting. A single answer has the inner ring. The buttons show icons and intervals, and each ring continues
down to the edge of the screen with the symbol of its answer; "?" at the top explains them.
The book at the top of the card, once the answer is shown, opens the dictionary entry of the word in place, with its parts, example and "Explain".
"More actions" at the top of the card, once
the answer is shown, has what is rarely needed: see the history of a word that was reviewed before, with the level, due date and number of reviews of each answer, skip a repetition, add a note to a word that is often forgotten, compare similar words, correct an
AI entry and exclude the word.
Screens at least 768 pixels wide have a rectangular panel per answer below the card instead of the rings. The last rating moves on by itself. With "Confirm ratings with a button",
at the top of a review and in the settings, ratings can be changed until the button in the corner is tapped;
leaving before that saves nothing. With a keyboard, Space shows the answer and later confirms, but never rates,
1 to 3 rate the outlined answer, the left and right arrows outline another one and Enter also confirms. "?" also lists all keys; see [keyboard](keyboard.md).

The server reschedules each rated direction and adds the rating to its history, all
or nothing. The next card is shown while the answer is saved. Without a connection, or if the server takes longer than
six seconds, the session [goes on](#without-a-connection). If saving fails otherwise, the card
comes back after the current one and is rated again. From the moment of the rating until the server confirms the answer, it is
also kept on the device. If it is not rated again, for example because the app was closed, it is
sent when the app, the next session or a new login starts, or when the connection or the user returns, on any screen, and counts from the time it was given. Leaving
right after the last rating saves it too. An answer that has to be repeated
cannot be rated before it is saved or waits on the device. An answer counts once: the server refuses it if the direction was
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

## Getting to know a new word

- **Guess.** If the user has met every character of a word of two to four, it starts with "What could it mean?" and four meanings, or "I know this". Right or
  wrong, the first look follows at once, already with the answer, and the question about the meaning is left out.
- **First look.** The answer also shows the shapes of the tones and, for up to two characters that are in no word the user has reviewed or
  marked as known, their parts with meaning and the [memory aid](dictionary.md#memory-aids-for-characters) or the button for it. "Own note" adds a [note](library.md#notes).
  "Words you know" lists up to two reviewed or known words with a character of the word in the same reading, the best known first.
  If a part gives the meaning and another the sound, these two are shown, otherwise all parts. Below are up to three characters that the user has
  met with the same part for the sound or, if there are none, for the meaning.
  The parts and the memory aid are shown again with the answer to a try of that character, and with every answer of the word that is rated in this session.
- **Tries**, two to four in this order. The last tap answers; then the word is shown with pinyin, tones and meaning, and the book opens its dictionary entry.
  - **Meaning,** one of two at random: the word is shown and read aloud, with four meanings; or the meaning is shown, with four words.
  - **New characters,** one try each: the word with a gap, its pinyin and meaning. A character made of two or three real parts is built from
    them, with three wrong parts. Any other is found among three that look alike, none of which makes another word of the library.
    Without new characters, a word of two to four different ones is put together from them in order, with up to three wrong ones.
  - **Sound,** one of two at random: the Hanzi without sound, and four times the same syllables with other tones, up to four syllables; or the word is only
    read aloud, with four words. The way a word is spoken, such as ní hǎo, is never offered as wrong. Without a Chinese voice, or if Listen shows pinyin,
    only the tones are asked.
  - **Gap,** if there are fewer than four tries so far and the example of the entry has the word once: the sentence without the word, and four words. The
    translation follows with the answer. Whether another word would fit too is not checked.
- **Wrong words** come from the other new words, then the library, then frequent words, preferably verbs for a verb and of the same length. They never share a
  meaning or the sound with the word.
- **Left out** is a try for which there is not enough to choose from. If the server cannot be reached for the choices, only the tones are tried.
- **Distance.** The fewer tries are left, the more steps come in between, from two to four, and five before the first rating. If less is left in the
  session, they come sooner. A wrong try is repeated after two steps until it is right.
- **Match.** A round of "Learn new words" with at least three new words matches them with their meanings on one screen, after all tries and before the first
  rating. A wrong pair is marked and can be tried again. Words that the user knows, or that share a meaning with another one, are left out.
- **"Learn new words"** starts a round of up to five new words and nothing else, as "New words" in the More menu, at the end of a session while new words wait, and in the
  library as "Learn new" when a filter or search shows some. Its ratings count. Its end offers more new words, then all words or the search.

## Limited sessions

A session covers all words unless the user limits it. The filter icon at the top of a review
shows the HSK levels, tags and lists that have due words, with their number, and "≈" for words with an estimated level, as [in the library](library.md#search-and-filters). It starts a session with
words that have one of the chosen levels, are in one of the chosen lists, and have any or, after a switch, all of the chosen tags. It is
only there before the first answer and if a due word has a level or a tag or is in a list. In the library, "Review … due"
starts a session with the words that fit the filter and text search, if one of them is due; with the
filter "Skill", only that skill is asked.

A limited session names its tags, lists or conditions above the button that shows the answer, next to "All words", which starts a
normal session with one tap. Its end screen counts what is still due in the chosen words
and in all words. The limit is part of the address and ends when the session is left: the Review
tab always starts with all words.

## Without a connection

After the start of the app, and once waiting answers are sent, the device keeps the first 100 words due within two days, with what helps to introduce new ones. If
the server cannot be reached, or takes longer than six seconds, a session starts from these. One line on the first card says that the answers are sent later.

- **Answers** wait on the device and are sent in order. Until then, it estimates when a word is due next, only to choose what to ask: a word answered Again
  comes back in the same session, and the next session does not ask the same words. The server decides, as for any [late answer](#review).
- **Undo** takes back an answer that still waits. One that was sent meanwhile is undone on the server, which needs a connection.
- **Left out** is what needs the server: limited sessions, practice, suggestions and progress. Explanations open only if they are on the device.
- **Settings** such as the length of a session are the last ones seen on this device.
- **When the connection returns** before the first answer, the session is loaded again. A session in progress goes on as it is.
- Another user who signs in deletes these words from the device.

## End of a session

X leaves a session for the screen from which the user came, or for the library if the app was opened in the review.

The end screen names the forgotten words, three at first. A tap on one of them, or on a word that reached a
higher level, opens its dictionary card in place. The screen offers one next step: another session while
something is due, or all words after a limited session, and below it new words to learn while some wait. Only when nothing is due does it also offer the
next two days, practice, "Untangle" while there are [mix-ups](progress.md#mix-ups), [AI exercises](#ai-exercises) and a suggested word.

After a session of eight minutes or more, also if that length was chosen only for this session, the screen offers up to three well-known words as
well, even while something is due. They are Solid or Strong, not due and not reviewed in the last 24 hours, and
fit the limit of the session. They are drawn at random; the one not seen for the longest time is twice as likely as the one seen last.
Each is asked in one skill, the one not reviewed for the longest time. They continue the same session, once, and their ratings count.

 Without any words to review in the library, the review leads to the search.

## Practice

Practice asks older words again without any effect on the schedule or the history, and the screen says so. There are three ways to it:

| From | Words | Order |
| --- | --- | --- |
| Library, with any filter or search, but not in the scheduled view | those shown | that of the library, such as "Longest not seen first" |
| "Known words" in the More menu | all | longest not seen first |
| End of a session, once nothing is due, and the statistics | often forgotten and still Shaky or Familiar | most forgotten first |

Only words that were reviewed before are taken. Those due now or within three days are left out, because their review comes first and would be too easy. With
the filter "Often forgotten", only those due now are left out, as most of these words come back soon. The button in the library appears if one of the words
loaded there can be practiced.

A round is drawn at random from the first words in that order, three times as many as it has. "Keep practicing" leaves out those of earlier rounds.
Before the first answer, a switch chooses how to ask, for the same words. It is stored with the account.

- **Questions** (default): one of the [tries](#getting-to-know-a-new-word) for each word, all kinds in turn, also about characters that the user has met. A wrong one comes back
  after five others until it is right. Five minutes are 15 words, and a round has at most 20.
- **Show and judge:** six words in five minutes. It asks the one skill of each word that was forgotten most often, or else is weakest. The word is shown with
  its answer first, then asked until it was right twice, with five other steps in between. The
  user only says "I knew it" or "Not yet". Up to two words of the library that are easy to mix up
  with it are shown with the answer: those with the same Hanzi and another reading, those that sound
  the same apart from the tone, or that have one other character. "Compare with similar words" in the menu compares the word
  with all of them at once; see [comparing words](dictionary.md#explaining-and-comparing-words).

## AI exercises

"AI exercises" in the More menu and at the end of a review opens a start screen. In the code they are called mixed practice. "New round" there asks DeepSeek for up to nine questions about four
words; opening the screen asks nothing.

- **Choices before a round.** All but the theme are stored with the account and used until they are changed.
  - **Difficulty:** Easier asks for sentences of 6 to 12 characters without new words, Normal for 8 to 18, Harder for 14 to 26 with richer grammar, up to two new
    words and wrong answers close to the right one. AI does not always keep to the length.
  - **Words:** Suggested, Least known, Often forgotten, Last reviewed (within 12 hours of the last review) or With tags. With fewer than four such words, a message asks for another choice.
  - **Length:** nine questions, or five: each word once and the mystery.
  - **Formats:** any can be turned off, and others take their place. One besides the duel and the mystery stays on.
  - **Theme:** one of those offered or typed. Left empty, the app chooses one that the last rounds did not have.

- **Suggested words.** Reviewed at least once, not excluded and not due, with up to four Hanzi. Often forgotten words that are still Shaky or Familiar come first, then
  the least known. Four are drawn from the first twelve. If one of these has a [similar word](#practice) that the user has met, it comes first.
- **Formats.** Each word is asked in two of them. A word with a similar one, or one that the user [confused](progress.md#mix-ups) with it, has two duels instead, one sentence for each of both. A mini mystery ends the round.
  - **Gap:** a sentence without the word, its English meaning, and four words.
  - **Riddle:** three clues in Chinese, from vague to obvious, and four words. "Next clue" shows the next one, as does a wrong choice. The answer is right if
    there was no wrong choice, however many clues were shown.
  - **Duel:** a sentence without the word, no English, and the two similar words.
  - **Wrong word:** a sentence in which one word was replaced by an absurd one, which the user taps. No English.
  - **Listen and build:** a sentence is read aloud, also slowly, and its words are put in order by tapping or dragging. If an earlier round on this device or the
    [sentences for grammar](grammar.md#sentences-by-ai) have one with the word that was not heard yet, it is used instead of asking AI. Without a Chinese voice, there is a riddle instead.
  - **Reply:** a line of a chat with the word, and three replies. No English.
  - **Mini mystery:** a story of four to seven sentences and a question. The user taps the sentence from which the answer follows.
- **Pinyin and tones** can be switched in the header at any time: all pinyin, only for words that are not known yet, or none, and tone colors or not. The device
  keeps this for AI exercises and [grammar practice](grammar.md#grammar-practice) together, apart from the reader.
- **The answer** says why each chosen word or reply was wrong, why the absurd word is absurd and why the sentence of the mystery proves the answer, if AI gave a reason. In a sentence to build, the
  words out of place are marked. New words are listed with a button to add each or all. It shows the right sentence or all clues with their meaning. A tap on a word opens its entry. "Remove question" deletes a bad question and its answer, and a message offers "Undo" for a few seconds.
- **What is sent.** A theme chosen by the app, the four words and the similar one with pinyin and meaning, up to 150 random known words and a rough level.
  It takes a key, at least 30 known words and four to ask about.
- **What is checked.** A question is dropped if its word is missing, a clue has one of its characters, wrong choices are too few, or a sentence is longer than 20
  characters (28 in a story; 30 and 34 if harder) or has more than one new word (two if harder). Wrong choices that share an English meaning with the right word in the dictionary are left out, as is a
  duel of two such words. A story needs exactly one sentence that proves the answer. With fewer than four questions left, or three in a short round, there is an error. Whether another wrong choice would fit too is not checked.
- **Keeping.** The last five rounds and their answers are stored on the device only and are not in a backup. A round that was left continues; a finished one can be
  played again and keeps its result until the first new answer. If the user leaves while AI writes, a message says when the round is ready.
