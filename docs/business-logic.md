# Business logic

This is a high-level description of the behavior currently implemented, not a
specification of future features. See [concepts](concepts.md) for terms and
intended behavior, the [roadmap](roadmap.md) for known gaps, and
[architecture](architecture.md) for the code and data model.

Read only the part that the task is about:

| Part | Contents |
| --- | --- |
| [Dictionary](business-logic/dictionary.md) | Search, AI entries, corrections, explaining, comparing, memory aids, word families, suggested words |
| [Reading](business-logic/reading.md) | Reader, hearing a text, help for a whole text, explaining a sentence, texts by AI, words the user knows already |
| [Library](business-logic/library.md) | Cards, filters, selecting many, tags, lists, import and export, notes, skills turned off, excluding, reset |
| [Review](business-logic/review.md) | Sessions, ratings, end of a session, practice, AI exercises |
| [Progress](business-logic/progress.md) | Statistics, motivation, training results, mix-ups |
| [Grammar](business-logic/grammar.md) | List, cards, practice, measure words, sentences by AI |
| [Characters](business-logic/characters.md) | Character screen and training |
| [Tones](business-logic/tones.md) | Tone training and speaking |
| [Listening](business-logic/listening.md) | Similar sounds and numbers, by ear and spoken |
| [Walking](business-logic/walking.md) | Words or a text to hear with the phone locked, and the words marked as hard |
| [Keyboard](business-logic/keyboard.md) | Keys on a computer, and how the app shows them |

## Accounts and ownership

- Users sign in with a username and password. Public email sign-up is disabled;
  accounts are provisioned through the CLI. A login ends after 30 days without using the
  app. Requests then show "Signed out" with a button to sign in.
- When a different user signs in on the same device, the search results, reader text and drafts, the
  copy of the training results, rounds of AI exercises, recent searches and library filter of the one before are deleted from it. Answers that were
  to reviews that were not sent yet and the AI key stay. Training results are sent before signing out; if the login had ended before that, those not sent yet are lost.
- Dictionary entries are shared. Flashcards, tags and lists belong to a user. A user
  can have only one flashcard for a given phrase, and tag names are unique per
  user.
- Entries added through the app are always marked as AI entries, and adding one that
  exists does not change it.

## Settings and speech

A bar at the top of the settings says which part is reached and opens the list of all, as in the grammar list.

Session length, retention (Relaxed, Normal or Thorough), pinyin for Listen, confirming ratings, the left-handed layout, reading aloud on tap, the skills for new words, how strictly spoken tones are checked, motivation, the weekly rhythm and the choices for texts by AI and for AI exercises are stored with the account and apply on all
devices. Character display preferences and the optional DeepSeek API key are stored in
browser local storage on that device, not in the user's server account. So is the choice of voices. The
key is accessible to scripts running in that browser origin and is sent
directly to DeepSeek for every AI feature.

Phrases can be read aloud with browser speech synthesis or, after a download of about 190 MB, with a natural voice that runs in
the browser. In the card "Voice" of the settings, the voice of the device and six natural voices say the same five examples, from a single word to a
long sentence; a tap on a natural one also chooses it. For the reader, example sentences, reviews, single words and the [listening training](business-logic/listening.md), the user chooses "Natural if
available" or "This device"; without a choice, the reader and example sentences use the natural one. A word tapped in the reader and its card count as single words. The card warns that the natural voice starts later and can say single words badly. The download is kept when interrupted.
If files that were on the device are missing where the natural voice should read, the device reads, and a question offers to download them, once after each start of the app. An iPhone without it
shows a hint once. The device also reads whatever has a character without a known reading or Latin letters, when the natural voice fails, and
always in the training of tones. After two failures, or two starts during which the app was closed, the natural voice is off until the user turns
it on again in the settings (after failures, also until the next start of the app).

Tapping a character of a headword
reads the word and opens the character's details; "Read aloud when tapped" in the
settings, on by default, turns the sound off. In a review this works only once the answer is shown. Users can also
practice pronunciation: browser speech recognition transcribes the attempt,
and the app compares the known readings of the recognized characters with the
expected pinyin, syllable by syllable. This checks what the browser understood
rather than scoring the audio itself, and it does not affect reviews. Both
features depend on available voices and browser support. If speech recognition
fails or is refused, a message explains why; in the installed app it suggests
opening Cipai in the browser.
