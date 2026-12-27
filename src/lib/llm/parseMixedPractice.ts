import {
  hasHanzi,
  joinWords,
  type MarkedWord,
} from '@/lib/grammar/grammar'
import type { PlannedQuestion } from '@/lib/mixed-practice/plan'
import type { MixedQuestion } from '@/lib/mixed-practice/round'
import type { MixedPracticeDto } from '@/server/api/flashcards/flashcards.schema'
import { listOf, readAiWord, writeWord } from './ai-words'
import { isRecord, isText, unexpectedFormat } from './checks'
import { levelOf } from './parseMemoryAid'

/** Only what the AI needs: tokens cost the user money. */
export const mixedPracticeRequest = (
  theme: string,
  questions: PlannedQuestion[],
  {
    known,
    knownWords,
    knownCharacters,
  }: Pick<MixedPracticeDto, 'known' | 'knownWords' | 'knownCharacters'>,
) => ({
  theme,
  level: levelOf(knownCharacters),
  known: known.join(' '),
  ...(knownWords <= known.length && { knownIsAll: true }),
  questions: questions.map(({ kind, word, other }, id) => ({
    id,
    kind,
    ...word,
    ...(other && { other: `${other.word} (${other.meaning})` }),
  })),
})

/** Eight questions are about 2,500 tokens. */
export const MAX_TOKENS = 4000

const MAX_LENGTH = 20
const WRONG_WORDS = 3
const CLUES = 3
/** Endings that say nothing about a word, such as 子 of 筷子. */
const ENDINGS = new Set(['子', '儿', '头'])

function readSentence(value: unknown): MarkedWord[] | undefined {
  const words = listOf(value).map(readAiWord)
  if (!words.length || !words.every((word) => word !== undefined))
    return undefined
  const text = joinWords(words)
  return hasHanzi(text) && [...text].length <= MAX_LENGTH
    ? words.map(({ text, pinyin }) => ({ text, pinyin }))
    : undefined
}

const write = (words: MarkedWord[]) => words.map(writeWord).join(' ')
const count = (words: MarkedWord[], text: string) =>
  words.filter((word) => word.text === text).length

/** Undefined if there are too few that differ from the answer and from each other. */
function readWrong(value: unknown, not: string): string[] | undefined {
  const used = new Set([not])
  const wrong = listOf(value)
    .flatMap((item) => readAiWord(listOf(item).slice(0, 2)) ?? [])
    .filter(({ text, pinyin }) => pinyin && !used.has(text) && used.add(text))
    .slice(0, WRONG_WORDS)
  return wrong.length === WRONG_WORDS ? wrong.map(writeWord) : undefined
}

const marked = ({ word, pinyin }: PlannedQuestion['word']) =>
  writeWord({ text: word, pinyin: pinyin.replaceAll(/\s/g, '') })

function readRiddle(
  item: Record<string, unknown>,
  { word }: PlannedQuestion,
): MixedQuestion | undefined {
  const wrong = readWrong(item.wrong, word.word)
  const telling = [...word.word].filter((char) => !ENDINGS.has(char))
  const clues = listOf(item.clues).flatMap((clue) => {
    if (!isRecord(clue) || !isText(clue.en)) return []
    const words = readSentence(clue.words)
    if (!words || telling.some((char) => joinWords(words).includes(char)))
      return []
    return [{ zh: write(words), en: clue.en.trim() }]
  })
  return wrong && clues.length === CLUES
    ? { kind: 'riddle', word: marked(word), clues, wrong }
    : undefined
}

function readQuestion(
  item: Record<string, unknown>,
  planned: PlannedQuestion,
): MixedQuestion | undefined {
  const { kind, word, other } = planned
  if (kind === 'riddle') return readRiddle(item, planned)
  const words = readSentence(item.words)
  if (!words || !isText(item.en) || count(words, word.word) !== 1)
    return undefined
  const shared = {
    word: marked(word),
    sentence: write(words),
    en: item.en.trim(),
  }
  if (kind === 'odd') {
    if (!isRecord(item.swap)) return undefined
    const { right } = item.swap
    const odd = readAiWord(listOf(item.swap.odd).slice(0, 2))
    const replaced = words.find(({ text }) => text === right)
    const isUsable =
      odd?.pinyin &&
      replaced?.pinyin &&
      replaced.text !== word.word &&
      count(words, replaced.text) === 1 &&
      count(words, odd.text) === 0
    return isUsable
      ? { ...shared, kind, right: writeWord(replaced), odd: writeWord(odd) }
      : undefined
  }
  if (kind === 'duel')
    return other && count(words, other.word) === 0
      ? { ...shared, kind, wrong: [marked(other)] }
      : undefined
  const wrong = readWrong(item.wrong, word.word)
  return wrong && { ...shared, kind, wrong }
}

/** In the order of the plan, without what is unusable. */
export function parseMixedPractice(
  response: unknown,
  planned: PlannedQuestion[],
): MixedQuestion[] {
  const items = listOf(isRecord(response) && response.questions).filter(isRecord)
  const questions = planned.flatMap((question, id) => {
    const item = items.find((other) => other.id === id)
    return (item && readQuestion(item, question)) ?? []
  })
  if (!questions.length) throw unexpectedFormat()
  return questions
}
