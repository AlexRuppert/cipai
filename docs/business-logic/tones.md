# Tone training

More, "Train tones" has two sides, "Hear" and "Speak"; the last one used is remembered. Hearing plays words of one or two
syllables, and the user taps the tones they heard. For speaking, see [below](#speaking-tones). It changes neither
the schedule nor the history. The last eight answers for each tone or pair and the choices of tones are stored with the [account](progress.md#training-results), the last 80 words and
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
- **Start screen.** How many tones are certain and which were missed lately, as a line, a bar and a table in the same colors, and one button to start. Only
  tones missed lately have an icon. A chosen group is named above the button, and a tap on it goes back to all. Everything else is in the options at the top right:
  groups, how the voice is checked, help if nothing can be heard, chosen and left out tones, and the rules.
- **Explanations for beginners.** What a round is, how to read the table, which ring is which syllable and "Nothing to hear?" are shown until ten
  answers are saved, for hearing and speaking apart.
- **Groups.** Rounds come from all tones and pairs, or first from those missed lately, getting there or not heard yet. The choice is kept.
  A group too small for a round is mixed with others, because the answer would be known otherwise. An empty one gives a round from all, and the app says so.
- **Train soon and leaving out.** A tap on a field of the table offers "Train soon", for the next round, and "Do not ask". The answer offers "Do not ask
  again" too, beside the reason. This works as in the [character training](characters.md#character-training), but for a tone or pair, not for a word.
- **Reason.** The answer says why the tones were picked. The question does not, because that could give them away.
- **Screen.** A round has no footer and keeps its buttons in place. On a phone, the tones are a quarter circle in the corner of the thumb, as for the
  [ratings](review.md#review): read from left to right, with the first syllable in the outer ring for the right hand and in the inner one for the left, and the way on in the corner. It is the same circle, with the same sizes, as for ratings. The left-handed
  setting applies. Wide screens have rectangles. The buttons to hear the word again or slowly are in the free corner beside it, on wide screens centered above. A chosen tone is filled. The
  start screen stays, because Safari allows sound only after a tap.
- **After a mistake** two buttons side by side play the word and a real word with the chosen tones, to go back and forth between them. It has the same
  syllables if the dictionary has such a word, however rare. Otherwise the voice says these syllables in the chosen tones, from characters with a
  single reading, and the answer says that there is no such word. If that is impossible, as with a neutral tone, a less similar word is played.
- **Without a Chinese voice** the screen explains how to install one.

## Speaking tones

Words, rounds, groups, "Train soon", leaving out and certainty work as for hearing, but with answers and choices of their own.

- **Question.** Hanzi, pinyin and meaning, and why a word is spoken differently from how it is written. The word can be heard
  first if there is a voice. The reason is shown until the first recording, as it gives nothing away.
- **Recording.** A tap starts it. It ends after a pause of 0.7 seconds, with a second tap, or after 4 seconds. The microphone is on only meanwhile.
- **Pitch** (default). The app measures the melody on the device and compares it with all tones or pairs. It draws the
  voice over the expected melody and names the tones it heard. It does not notice a wrong syllable. A neutral ending is judged leniently.
  Pairs that sound nearly alike, such as 1 – 2 and 1 – 3, can be mistaken for each other. After five clear
  recordings it also considers how high the user usually speaks; only that range is stored, never a recording.
- **Strictness.** Five levels from very lenient to very strict, normal by default, in the settings and in the options of the training. It is stored with the account,
  applies from the next recording and only to pitch. Results already counted stay.
- **Recognition.** The browser writes down what it understood, and the app compares the readings syllable by syllable, as in the
  [pronunciation practice](../business-logic.md#settings-and-speech). The choice is offered if the browser has speech recognition. If that is refused or
  offline, the app says so and uses pitch until it is opened again.
- **What counts.** The best of the first two clear attempts, saved once it is certain: a first right one at once, a first wrong one after
  the second attempt or when moving on. An unclear recording is no attempt, and a word without any is not saved.
  The line above the microphone says whether the next try still counts. The microphone is the main button until the result is certain, then the way on is.
- **Keys.** Space records, Enter goes on, P plays the word and Y the user's own voice.
