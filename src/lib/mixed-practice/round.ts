import {
  isBasicWord,
  joinWords,
  readWords,
  type MarkedWord,
} from '../grammar/grammar'
import { writeWord } from '../llm/ai-words'
import { shuffle } from '../training/certainty'
import { SAVED_ROUNDS } from './plan'

/** All Chinese is stored with pinyin, as in "我|wo3 知道|zhi1dao4 。". */
interface Asked {
  /** What the question is about: "知道|zhi1dao4". */
  word: string
}
export type SentenceQuestion = Asked & {
  kind: 'gap' | 'duel'
  sentence: string
  en: string
  wrong: string[]
}
export type RiddleQuestion = Asked & {
  kind: 'riddle'
  /** From vague to obvious. */
  clues: { zh: string; en: string }[]
  wrong: string[]
}
export type OddQuestion = Asked & {
  kind: 'odd'
  /** The right one. */
  sentence: string
  en: string
  /** Its word that is replaced, and what is shown instead. */
  right: string
  odd: string
}
export type MixedQuestion = SentenceQuestion | RiddleQuestion | OddQuestion

export interface MixedRound {
  id: string
  theme: string
  questions: MixedQuestion[]
  /** Whether the answers so far were right, in the order of the questions. */
  answers: boolean[]
}

export const textOf = (marked: string) => joinWords(readWords(marked))

export const isFinished = ({ questions, answers }: MixedRound) =>
  answers.length >= questions.length

/** With the next answer. A finished round that is played again keeps its result until then. */
export const withAnswer = (
  round: MixedRound,
  isRight: boolean,
): MixedRound => ({
  ...round,
  answers: [...(isFinished(round) ? [] : round.answers), isRight],
})

/** The right word and the wrong ones, mixed. */
export const optionsOf = (
  { word, wrong }: SentenceQuestion | RiddleQuestion,
  random: () => number = Math.random,
): MarkedWord[] => shuffle([word, ...wrong], random).flatMap(readWords)

/** The words as shown, with the one that does not belong. */
export const withOdd = ({ sentence, right, odd }: OddQuestion): MarkedWord[] =>
  readWords(sentence).flatMap((word) =>
    word.text === textOf(right) ? readWords(odd) : word,
  )

/** The same sentence with one word marked, as `GrammarSentence` highlights it. */
export const highlight = (sentence: string, text: string) =>
  readWords(sentence)
    .map((word) =>
      writeWord(word.text === text ? { ...word, part: text } : word),
    )
    .join(' ')

/** The texts that must be understood to answer, each with the words it consists of. */
export function textsToRead(question: MixedQuestion): MarkedWord[][] {
  if (question.kind === 'riddle')
    return question.clues.map(({ zh }) => readWords(zh))
  const target = textOf(question.word)
  const words =
    question.kind === 'odd'
      ? [...readWords(question.sentence), ...readWords(question.odd)]
      : readWords(question.sentence)
  return [words.filter(({ text }) => text !== target)]
}

/** All words that a question or its answer shows. */
export const allWords = (question: MixedQuestion): MarkedWord[] =>
  [
    question.word,
    ...(question.kind === 'riddle'
      ? question.clues.map(({ zh }) => zh)
      : [question.sentence]),
    ...(question.kind === 'odd' ? [question.odd] : question.wrong),
  ]
    .flatMap(readWords)
    .filter(({ pinyin }) => pinyin)

const isSingle = ({ text, pinyin }: MarkedWord) =>
  !!pinyin && [...text].length === 1

/** From the longest: AI often splits 新鲜 into 新 and 鲜. */
const JOINED_LENGTHS = [3, 2]

const joined = (words: MarkedWord[]): MarkedWord => ({
  text: joinWords(words),
  pinyin: words.map(({ pinyin }) => pinyin).join(''),
})

/** What may be a word that AI split. Words that the question needs apart stay. */
function splitAt(
  words: MarkedWord[],
  start: number,
  length: number,
  keep: string[],
) {
  const parts = words.slice(start, start + length)
  const isPossible =
    parts.length === length &&
    parts.every((word) => isSingle(word) && !keep.includes(word.text)) &&
    !parts.every(({ text }) => isBasicWord(text))
  return isPossible ? joined(parts) : undefined
}

const sentencesOf = (question: MixedQuestion) =>
  question.kind === 'riddle'
    ? question.clues.map(({ zh }) => zh)
    : [question.sentence]

const keptApart = (question: MixedQuestion) => [
  textOf(question.word),
  ...(question.kind === 'odd' ? [textOf(question.right)] : []),
]

/** To look up in the dictionary before `joinSplitWords`. */
export const possibleWords = (question: MixedQuestion): MarkedWord[] =>
  sentencesOf(question).flatMap((sentence) => {
    const words = readWords(sentence)
    return words.flatMap((_, start) =>
      JOINED_LENGTHS.flatMap(
        (length) => splitAt(words, start, length, keptApart(question)) ?? [],
      ),
    )
  })

/** Joins the characters of words that AI split and the dictionary has. */
export function joinSplitWords(
  question: MixedQuestion,
  isWord: (word: MarkedWord) => boolean,
): MixedQuestion {
  const keep = keptApart(question)
  const join = (sentence: string) => {
    const words = readWords(sentence)
    const result: MarkedWord[] = []
    for (let at = 0; at < words.length;) {
      const length = JOINED_LENGTHS.find((count) => {
        const word = splitAt(words, at, count, keep)
        return word && isWord(word)
      })
      result.push(length ? joined(words.slice(at, at + length)) : words[at]!)
      at += length ?? 1
    }
    return result.map(writeWord).join(' ')
  }
  return question.kind === 'riddle'
    ? {
        ...question,
        clues: question.clues.map(({ zh, en }) => ({ zh: join(zh), en })),
      }
    : { ...question, sentence: join(question.sentence) }
}

/** The words with a wrong answer, each once. */
export const missedWords = ({ questions, answers }: MixedRound): string[] => [
  ...new Set(
    questions.filter((_, i) => answers[i] === false).map(({ word }) => word),
  ),
]

/** Without a bad question, whose answer then does not count either. */
export const withoutQuestion = (
  round: MixedRound,
  index: number,
): MixedRound => ({
  ...round,
  questions: round.questions.filter((_, i) => i !== index),
  answers: round.answers.filter((_, i) => i !== index),
})

/** The newest first. A round without questions is dropped, as are the oldest. */
export const putRound = (
  rounds: readonly MixedRound[],
  round: MixedRound,
): MixedRound[] =>
  (rounds.some(({ id }) => id === round.id)
    ? rounds.map((other) => (other.id === round.id ? round : other))
    : [round, ...rounds]
  )
    .filter(({ questions }) => questions.length)
    .slice(0, SAVED_ROUNDS)
