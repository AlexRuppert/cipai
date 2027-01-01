# Grammar

More, "Grammar" lists all 173 grammar points by chapter, and can be limited to one HSK level. Each says how many of the
words it needs are missing, meaning neither in the library nor marked as known.
About 30 very basic words, such as 我, 的 or 不, never count as missing; they are listed in [grammar.ts](../../src/lib/grammar/grammar.ts).

- **States.** A point is new until the user puts it into learning or marks it as known, with two buttons in the list and on the point. A second tap makes
  it new again, and a known point can go back into learning. "I know a level", in the menu next to "Practice", marks all points up to an HSK level as known, also those in learning, and can be undone.
  States belong to the account and are part of a [backup](../concepts.md#backups).
- **Next for you,** on top, is the easiest new point whose words the user has. There is none while searching, or if every new point lacks words.
- **Search and filters.** The search finds English terms such as "passive", the Chinese words of a pattern such as 虽然 但是, and their pinyin. Points can be
  limited to a level and to new, learning or known ones. A point whose state was just changed stays until the filter changes. The dictionary search finds no grammar.
- **Chapters.** A bar at the top says which chapter is on the screen, and opens the menu of all. The heading of each chapter says how many of its points are new,
  in learning and known, also as a bar. It counts the whole chapter, whatever the filter shows.
- **Missing words,** the last of the filters, lists these words for all points shown, with the points that need them, and adds one or all of them.
- **With your words,** below the examples of a point, has the [sentences that AI wrote](#sentences-by-ai) for it.
- **A point** shows its pattern, an explanation, examples, the words it needs, and, if there are any, common mistakes and similar points. Links that stay
  at the top lead to these parts, each with its own color. The texts come with the app and
  are marked as written by AI.
- **Chinese** has pinyin and the colors of the tones everywhere. A tap on a word opens its entry.
- **Links.** The card of a word such as 把 lists the points about it, below its meanings and the easiest first. Only the entry with the right reading has them:
  得 (de) and 得 (děi) lead to different points. Explanations of [sentences](reading.md#explaining-a-sentence) and of examples link to points too. A point opened from there lies over the
  screen, which stays as it was.
- **Highlights.** In correct sentences, the fixed words of the pattern have a colored box, and what fills a slot is underlined and named, such as "object".

## Grammar practice

"Practice" on the grammar screen asks about points in learning, without due dates. It changes neither the schedule nor the state of a point.

- **A round** has up to ten questions about up to five points: those missed last come first, then those never practiced, then those practiced
  longest ago. With fewer points, each is asked up to four times. Without any in learning, the screen says so.
- **Order:** the parts of a pattern are mixed with two that do not belong. The English meaning is shown, and the pattern with blanks for its Chinese words. A tap puts a part
  into the next empty place or takes it back; dragging puts it anywhere, and the parts there move over. The other words stay in place, because they could often stand elsewhere. Other
  right orders count too, such as 今天我去 for 我今天去.
- **Pinyin and tones** can be switched in the header, as in [AI exercises](review.md#ai-exercises). After the answer, new words of the sentence can be added,
  and parts that were put in the wrong place are marked.
- **Sentences:** the four examples of a point, up to eight more that only practice has, and the user's [own](#sentences-by-ai).
- **Gap:** a fixed word of the pattern is missing, with four choices. The wrong ones were chosen by hand for each sentence.
- **Pick:** the wrong and the right sentence of "Watch out".
- **The answer** shows the right sentence with its pattern and why, and leads to the point.
- **Results.** For each point, the [account](progress.md#training-results) stores whether all answers of the last round were right, for the last five days it was practiced. A point left
  before its last question does not count.
- **Mark as known?** If the last two of these days were good, the result of the round offers it. It can be undone there. A point put into
  learning starts without results.

## Practicing measure words

The button "个?" beside "Practice" and the one on the point "Counting things" start a round about 38 measure words. It changes neither the schedule nor the state of a point.

- **A round** has five measure words and ten questions: those missed last come first, then new ones, the most useful first, then others to refresh. The second question
  about each comes at the end, with another noun.
- **New ones** are shown before they are asked, with what they are used for and three examples.
- **Questions.** Mostly a noun with its meaning and four measure words, in about a third "一张 ?" and four nouns. Wrong answers are those easily confused first, such as 根 and 支 for 条.
  个 is offered in about two of three questions where it is wrong. What is right too, such as 瓶 for 酒, is never offered as wrong.
- **Nouns** of the library and those marked as known come first, then the easiest. All are official HSK words.
- **The answer** shows the whole phrase to hear, what the measure word is used for and which others are right too. After 个, it says that people understand it. In reversed
  questions, the other nouns are shown with theirs. A new noun can be added.
- **The end** lists the missed phrases and says how many measure words are known, meaning that the last two answers were right.
- **Pinyin and tones** follow the same switches as the grammar practice. The last five answers for each are stored with the [account](progress.md#training-results). Without a
  connection, a round works too, but does not know which nouns the user has met. Wrong answers are not added to the [mix-ups](progress.md#mix-ups).

## Sentences by AI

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
