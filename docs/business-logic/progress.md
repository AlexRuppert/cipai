# Progress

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

## Training results

Answers and choices ("Train soon", "Do not ask") of the character, part, tone, listening, grammar and measure word training, the words [marked on a walk](walking.md#marked-words), and the [mix-ups](#mix-ups), belong to the account. The device keeps a copy, so an answer never waits
for the connection; what could not be sent is sent with the next answer, when a training is opened, when the app starts, or when the connection or the user returns. Opening a training first loads what was answered on
other devices. If two devices change the same character, tone or point, the one that sends last counts.

Results from before 2026-12-27 were only on the device. They are added to the account by themselves, except where it already knows something about the same item.

## Mix-ups

The app remembers which wrong answer the user chose, as a pair with the right one and the day.

- **Where from.** Questions for new words and in practice whose answers are words, meanings or characters, matching pairs, the character training, hearing tones, and
  gaps, duels and riddles of AI exercises. The first guess at a new word does not count, nor does an AI question that was removed. Questions with
  tiles, about parts, or about how a character is read are left out, because they do not confuse one word or character with another.
- **State.** A pair that was confused twice is a mix-up, until the two were told apart on two different days. One mistake was a guess if they are told apart the next
  time. Either way, another mistake makes the pair a mix-up again. Telling apart means that both could be chosen and the answer was right.
- **Offered again.** In questions for new words, in practice and in the character training, what was confused with the word or character comes first among the wrong answers, also after a single mistake. A word
  that means or sounds the same is still left out. The duel of a round of AI exercises takes a mix-up if there is one, then a pair confused once, then two similar words. Both words must
  have been met, and one of them must be among the words that the round may use.
- **The screen** "Mix-ups" in More lists the pairs of words and characters, the latest first, only while there are any. A tap opens the card of a word. Removing a pair
  forgets its mistakes, and "Undo" brings them back.
- **Tones** that were confused are remembered but not shown. The [tone training](tones.md) asks missed tones more often anyway.
- **Untangle** is a round about one pair, without AI and without changing the schedule. It is started with the large button on the screen, with the small one on a pair, or at the end of a [session](review.md#end-of-a-session) once
  nothing is due. Unless the user chose the pair, it takes one that was not told apart today, the most often confused first.
  - It shows both side by side and marks the characters that differ. If only one character differs, its parts are below, with those marked that the other one lacks.
  - Then come six questions, three with each of the two as the right answer: the word for a meaning, for the sound (or pinyin, without a voice or if Listen shows pinyin) or for a gap in its example
    sentence with English, and the meaning of a word. What would have two right answers is left out, such as the meaning if both mean the same. If nothing can be asked about one of them, the pair has no button.
  - The answers count for the pair like all others. The end says whether it is solved or needs another day, and offers the next pair.
