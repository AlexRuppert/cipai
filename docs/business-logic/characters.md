# Characters

More, "Characters" shows every character of the words in the library or marked as known, the most common first. It is known if one word
with it is known as in the [reader](reading.md#reading-a-text), and learning otherwise. The number can be lower than the milestone, which counts every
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

## Character training

"Train characters" asks ten characters from words reviewed at least once or marked as known. It changes neither the schedule nor the history,
nor what counts as known. The last five answers for each character and the choices of characters are stored with the [account](progress.md#training-results), the last 30 characters
and the chosen group on the device only.
The device therefore chooses the ten characters, and the server makes the questions about them.

- **Recall:** the character alone. The user says "I knew it" or "Not yet" after seeing the answer; one reading is enough.
- **Gap:** a word of the user with two to four characters, one of them missing, and its meaning. Of the four choices, no wrong one makes another
  word of the library, however large it is.
- **Lookalikes:** reading and meaning, and four characters that look alike. These share a rare part, such as 青 in 请 and 情, or are in a
  fixed list of simple shapes, such as 未 and 末.
  If each of the four has another part for the meaning, the answer names these, such as 氵 water and 讠 speech.
- **Sound:** a character with a part that hints at its sound, and one the user has met with the same part, such as 清 with 青 as in 请. The
  user chooses its pinyin from four syllables, the wrong ones preferably rhyming. Only if the part still sounds the same or rhymes.
- **Choice.** The four kinds take turns as far as a character allows. Characters missed lately (the last answer, or two of the last five)
  come most often, those still being learned twice as often as known ones, and those of the last three rounds only if there are too few others.
- **Reason.** Each question says why it was picked, the first that fits: you chose it, missed lately, not trained yet, still learning, to refresh.
- **Groups.** Rounds come from all characters, or only from those missed lately, still being learned or not trained yet. The choice is kept. A
  small group gives a shorter round; while a group is empty, rounds use all, and the app says so.
- **Train soon**, on the card of a character on the Characters screen or in the result, puts it at the start of the next round, whatever the
  group. With more than ten, the others wait for the round after. It is used up by an answer, not by leaving the round.
- **Leaving out.** "Do not ask" on that card, or "Do not ask again" with an answer, stops all questions about a character.
- **Screen.** Like the review, it has no footer, and its buttons stay in place near the thumb. An icon at the top opens the rules, the groups,
  and the characters chosen or left out, where a tap takes that back. A new group applies to the next round, which can be started there.

## Common parts

"Learn common parts" on the Characters screen, also with an empty library, teaches 41 parts that hint at the meaning of many characters, such as 氵 for
water. The list, with its meanings and example characters, is written by hand in [meaning-parts.ts](../../src/lib/characters/meaning-parts.ts).

- **A round** has five parts: those missed lately first, then new ones, the most useful first, then others to refresh.
- **A new part** is shown with its meaning and three characters, those in the user's words first. Then come two questions for each part: what it means, and
  which of four characters has to do with it. No wrong character contains the part or one with a related meaning.
- **Learned** means that the last two answers were right. The Characters screen and the result say how many are. Nothing becomes due.
