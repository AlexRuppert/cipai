import { areAlike, shareMeaning } from '../dictionary/synonyms'
import {
  isBasicWord,
  joinWords,
  readWords,
  type MarkedWord,
  type WordGroup,
} from '../grammar/grammar'
import { writeWord } from '../llm/ai-words'
import { shuffle } from '../training/certainty'
import type { Reading } from '../speech/tts'
import { SAVED_ROUNDS } from './plan'

/** All Chinese is stored with pinyin, as in "我|wo3 知道|zhi1dao4 。". */
interface Asked {
  /** What the question is about: "知道|zhi1dao4". */
  word: string
  /** Why the absurd word is wrong, or what a sentence of a story tells. In English; AI may omit it. */
  why?: string
  /** Why each wrong choice is wrong, by its text. */
  whys?: Record<string, string>
}
export type SentenceQuestion = Asked & {
  kind: 'gap' | 'duel'
  sentence: string
  en: string
  wrong: string[]
}
interface Translated {
  zh: string
  en: string
}
export type RiddleQuestion = Asked & {
  kind: 'riddle'
  /** From vague to obvious. */
  clues: Translated[]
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
export type ListenQuestion = Asked & {
  kind: 'listen'
  sentence: string
  en: string
}
export type ReplyQuestion = Asked & {
  kind: 'reply'
  /** What somebody writes in a chat. */
  sentence: string
  en: string
  reply: Translated
  /** Replies that do not fit. */
  wrong: string[]
}
export type MysteryQuestion = Asked & {
  kind: 'mystery'
  story: Translated[]
  ask: Translated
  /** In English. */
  answer: string
  /** Which sentence of the story answers it. */
  proof: number
}
export type MixedQuestion =
  | SentenceQuestion
  | RiddleQuestion
  | OddQuestion
  | ListenQuestion
  | ReplyQuestion
  | MysteryQuestion
export type ChoiceQuestion = SentenceQuestion | RiddleQuestion | ReplyQuestion

export interface MixedRound {
  id: string
  theme: string
  questions: MixedQuestion[]
  /** Whether the answers so far were right, in the order of the questions. */
  answers: boolean[]
}

export const textOf = (marked: string) => joinWords(readWords(marked))

/** For reading a sentence aloud. */
export function readingOf(marked: string): Reading {
  const words = readWords(marked)
  return { text: joinWords(words), words, place: 'sentences' }
}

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

export const rightOf = (question: ChoiceQuestion) =>
  question.kind === 'reply' ? question.reply.zh : question.word

/** The right word or reply and the wrong ones, mixed. */
export const optionsOf = (
  question: ChoiceQuestion,
  random: () => number = Math.random,
): MarkedWord[][] =>
  shuffle([rightOf(question), ...question.wrong], random).map(readWords)

/** The wrong choices that were made, with why they are wrong. */
export const mistakesOf = (
  question: MixedQuestion,
  chosen: readonly string[],
): { zh: string; why?: string }[] =>
  'wrong' in question
    ? chosen.flatMap((text) => {
        const zh = question.wrong.find((marked) => textOf(marked) === text)
        return zh ? { zh, why: question.whys?.[text] } : []
      })
    : []

/** Fewer words say nothing about what was heard. */
export const MIN_HEARD_WORDS = 4

/** The words of a sentence, each with the punctuation after it. */
export const piecesOf = (sentence: string): WordGroup[] =>
  readWords(sentence).reduce<WordGroup[]>((pieces, word) => {
    const last = pieces.at(-1)
    if (word.pinyin) pieces.push({ words: [word], after: '' })
    else if (last) last.after += word.text
    return pieces
  }, [])

const textOfPieces = (pieces: WordGroup[]) =>
  pieces.map(({ words }) => joinWords(words)).join('')

/** The same words may change places. */
export const isAsHeard = (sentence: string, pieces: WordGroup[]) =>
  textOfPieces(pieces) === textOfPieces(piecesOf(sentence))

/** To build the sentence from; never in the right order already. */
export function mixedPieces(
  sentence: string,
  random: () => number = Math.random,
): WordGroup[] {
  const pieces = shuffle(piecesOf(sentence), random).map((piece) => ({
    ...piece,
    after: '',
  }))
  return isAsHeard(sentence, pieces) ? [...pieces.slice(1), pieces[0]!] : pieces
}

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
  const target = textOf(question.word)
  const texts = sentencesOf(question).map(readWords)
  if (question.kind === 'odd') texts[0]!.push(...readWords(question.odd))
  return texts.map((words) => words.filter(({ text }) => text !== target))
}

/** All words that a question or its answer shows. */
export const allWords = (question: MixedQuestion): MarkedWord[] =>
  [
    question.word,
    ...sentencesOf(question),
    ...(question.kind === 'odd' ? [question.odd] : []),
    ...('wrong' in question ? question.wrong : []),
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

/** AI is asked for more, as some may be left out. */
const WRONG_WORDS = 3

/**
 * Without wrong choices that could be right too, because they mean the same. Undefined if too
 * few are left.
 */
export function withoutSynonyms(
  question: MixedQuestion,
  meaningsOf: (word: MarkedWord) => string[],
): MixedQuestion | undefined {
  const { kind } = question
  if (kind !== 'gap' && kind !== 'duel' && kind !== 'riddle') return question
  const [right] = readWords(question.word)
  const meanings = meaningsOf(right!)
  const wrong = question.wrong
    .filter((marked) => {
      const [word] = readWords(marked)
      return (
        !areAlike(right!.text, word!.text) &&
        !shareMeaning(meanings, meaningsOf(word!))
      )
    })
    .slice(0, WRONG_WORDS)
  return wrong.length < (kind === 'duel' ? 1 : WRONG_WORDS)
    ? undefined
    : { ...question, wrong }
}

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

/** With each of its Chinese sentences changed; single words stay. */
function changeSentences(
  question: MixedQuestion,
  change: (zh: string) => string,
): MixedQuestion {
  const changeZh = ({ zh, en }: Translated) => ({ zh: change(zh), en })
  switch (question.kind) {
    case 'riddle':
      return { ...question, clues: question.clues.map(changeZh) }
    case 'mystery':
      return {
        ...question,
        ask: changeZh(question.ask),
        story: question.story.map(changeZh),
      }
    case 'reply':
      return {
        ...question,
        sentence: change(question.sentence),
        reply: changeZh(question.reply),
        wrong: question.wrong.map(change),
      }
    default:
      return { ...question, sentence: change(question.sentence) }
  }
}

function sentencesOf(question: MixedQuestion): string[] {
  const sentences: string[] = []
  changeSentences(question, (zh) => {
    sentences.push(zh)
    return zh
  })
  return sentences
}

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
  return changeSentences(question, join)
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

/** Undoes `withoutQuestion`. The user may have answered others meanwhile. */
export function withQuestionAgain(
  round: MixedRound,
  removed: {
    question: MixedQuestion
    index: number
    /** Undefined if it was not answered. */
    answer: boolean | undefined
  },
  /** Of the question that is shown. */
  position: number,
): { round: MixedRound; position: number } {
  const { questions, answers } = round
  const { question, index, answer } = removed
  if (answer === undefined) {
    // the answers are in the order of the questions, so it cannot go before one with an answer
    const at = Math.max(index, answers.length)
    return {
      round: { ...round, questions: questions.toSpliced(at, 0, question) },
      position,
    }
  }
  const at = Math.min(index, answers.length)
  // a finished round that starts again keeps its answers until the first one
  const isAtStart = position === 0 && isFinished(round)
  return {
    round: {
      ...round,
      questions: questions.toSpliced(at, 0, question),
      answers: answers.toSpliced(at, 0, answer),
    },
    position: at <= position && !isAtStart ? position + 1 : position,
  }
}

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
