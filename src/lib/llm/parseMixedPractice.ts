import {
  hasHanzi,
  joinWords,
  type MarkedWord,
} from '@/lib/grammar/grammar'
import type { PlannedQuestion } from '@/lib/mixed-practice/plan'
import {
  MIN_HEARD_WORDS,
  type MixedQuestion,
} from '@/lib/mixed-practice/round'
import type { Difficulty } from '@/lib/mixed-practice/wishes'
import type { MixedPracticeDto } from '@/server/api/flashcards/flashcards.schema'
import { listOf, readAiWord, writeWord } from './ai-words'
import { isRecord, isText, unexpectedFormat } from './checks'
import { levelOf } from './parseMemoryAid'

/** Only what the AI needs: tokens cost the user money. */
export const mixedPracticeRequest = (
  theme: string,
  difficulty: Difficulty,
  questions: PlannedQuestion[],
  {
    known,
    knownWords,
    knownCharacters,
  }: Pick<MixedPracticeDto, 'known' | 'knownWords' | 'knownCharacters'>,
) => ({
  theme,
  ...(difficulty !== 'normal' && { difficulty }),
  level: levelOf(knownCharacters),
  known: known.join(' '),
  ...(knownWords <= known.length && { knownIsAll: true }),
  questions: questions.flatMap(({ kind, word, other, ready }, id) =>
    ready
      ? []
      : {
          id,
          kind,
          ...word,
          ...(other && { other: `${other.word} (${other.meaning})` }),
        },
  ),
})

/** Nine questions with reasons are about 5,000 tokens. */
export const MAX_TOKENS = 9000

/** In characters. In a story, the sentences around it help. */
interface Limits {
  sentence: number
  story: number
}
const LIMITS: Record<Difficulty, Limits> = {
  easier: { sentence: 20, story: 28 },
  normal: { sentence: 20, story: 28 },
  harder: { sentence: 30, story: 34 },
}
/** More than are shown: `withoutSynonyms` may leave some out. */
const WRONG_WORDS = { min: 3, max: 5 }
const CLUES = 3
const WRONG_REPLIES = 2
const STORY_LENGTH = { min: 4, max: 7 }
/** Endings that say nothing about a word, such as 子 of 筷子. */
const ENDINGS = new Set(['子', '儿', '头'])

function readSentence(
  value: unknown,
  maxLength: number,
): MarkedWord[] | undefined {
  const words = listOf(value).map(readAiWord)
  if (!words.length || !words.every((word) => word !== undefined))
    return undefined
  const text = joinWords(words)
  return hasHanzi(text) && [...text].length <= maxLength
    ? words.map(({ text, pinyin }) => ({ text, pinyin }))
    : undefined
}

const write = (words: MarkedWord[]) => words.map(writeWord).join(' ')
const count = (words: MarkedWord[], text: string) =>
  words.filter((word) => word.text === text).length

/** The reasons of AI by the text of the choice. Without any, there is no field. */
function readWhys(items: [text: string | undefined, why: unknown][]) {
  const whys = items.flatMap(([text, why]) =>
    text && isText(why) ? [[text, why.trim()] as const] : [],
  )
  return whys.length ? { whys: Object.fromEntries(whys) } : {}
}

const readWhy = (why: unknown) => (isText(why) ? { why: why.trim() } : {})

const whysOfWords = (value: unknown) =>
  readWhys(
    listOf(value).map((item) => {
      const [text, , why] = listOf(item)
      return [isText(text) ? text : undefined, why]
    }),
  )

/** Undefined if there are too few that differ from the answer and from each other. */
function readWrong(value: unknown, not: string): string[] | undefined {
  const used = new Set([not])
  const wrong = listOf(value)
    .flatMap((item) => readAiWord(listOf(item).slice(0, 2)) ?? [])
    .filter(({ text, pinyin }) => pinyin && !used.has(text) && used.add(text))
    .slice(0, WRONG_WORDS.max)
  return wrong.length >= WRONG_WORDS.min ? wrong.map(writeWord) : undefined
}

const marked = ({ word, pinyin }: PlannedQuestion['word']) =>
  writeWord({ text: word, pinyin: pinyin.replaceAll(/\s/g, '') })

/** A sentence with its English, as a clue or in a story. */
function readTranslated(value: unknown, maxLength: number) {
  if (!isRecord(value) || !isText(value.en)) return undefined
  const words = readSentence(value.words, maxLength)
  return words && { words, zh: write(words), en: value.en.trim() }
}

const onlyHanzi = (text: string) => text.replaceAll(/\P{Script=Han}/gu, '')

const withoutWords = ({ zh, en }: { zh: string; en: string }) => ({ zh, en })

function readReply(
  item: Record<string, unknown>,
  { word }: PlannedQuestion,
  { sentence }: Limits,
): MixedQuestion | undefined {
  const line = readTranslated(item, sentence)
  const items = listOf(item.replies)
  const replies = items.map((reply) => readTranslated(reply, sentence))
  const [reply, ...wrong] = replies.filter((other) => other !== undefined)
  const texts = new Set([reply, ...wrong].map((r) => r && joinWords(r.words)))
  const isUsable =
    line &&
    reply &&
    count(line.words, word.word) === 1 &&
    wrong.length === WRONG_REPLIES &&
    replies.length === texts.size
  return isUsable
    ? {
        kind: 'reply',
        word: marked(word),
        sentence: line.zh,
        en: line.en,
        reply: withoutWords(reply),
        wrong: wrong.map(({ zh }) => zh),
        ...readWhys(
          wrong.map(({ words }, index) => {
            const other = items[index + 1]
            return [joinWords(words), isRecord(other) ? other.why : undefined]
          }),
        ),
      }
    : undefined
}

function readMystery(
  item: Record<string, unknown>,
  { word }: PlannedQuestion,
  limits: Limits,
): MixedQuestion | undefined {
  const items = listOf(item.story)
  const story = items
    .map((sentence) => readTranslated(sentence, limits.story))
    .filter((sentence) => sentence !== undefined)
  const ask = readTranslated(item.ask, limits.sentence)
  const { answer } = item
  // AI sometimes repeats the whole sentence instead of its text
  const repeated = readTranslated(item.proof, limits.story)
  const proof = repeated ? joinWords(repeated.words) : item.proof
  const proofs = isText(proof)
    ? story.flatMap(({ words, en }, index) => {
        const isProof = hasHanzi(proof)
          ? // it may be without "I said:"
            onlyHanzi(joinWords(words)).includes(onlyHanzi(proof))
          : // or in English
            en === proof.trim()
        return isProof ? [index] : []
      })
    : []
  const isUsable =
    ask &&
    isText(answer) &&
    // without one of its sentences, a story makes no sense
    story.length === items.length &&
    story.length >= STORY_LENGTH.min &&
    story.length <= STORY_LENGTH.max &&
    proofs.length === 1 &&
    [ask, ...story].some(({ words }) => count(words, word.word))
  return isUsable
    ? {
        kind: 'mystery',
        word: marked(word),
        story: story.map(withoutWords),
        ask: withoutWords(ask),
        answer: answer.trim(),
        proof: proofs[0]!,
        ...readWhy(item.why),
      }
    : undefined
}

function readRiddle(
  item: Record<string, unknown>,
  { word }: PlannedQuestion,
  { sentence }: Limits,
): MixedQuestion | undefined {
  const wrong = readWrong(item.wrong, word.word)
  const telling = [...word.word].filter((char) => !ENDINGS.has(char))
  const clues = listOf(item.clues).flatMap((clue) => {
    const read = readTranslated(clue, sentence)
    return read && !telling.some((c) => joinWords(read.words).includes(c))
      ? withoutWords(read)
      : []
  })
  return wrong && clues.length === CLUES
    ? {
        kind: 'riddle',
        word: marked(word),
        clues,
        wrong,
        ...whysOfWords(item.wrong),
      }
    : undefined
}

function readQuestion(
  item: Record<string, unknown>,
  planned: PlannedQuestion,
  limits: Limits,
): MixedQuestion | undefined {
  const { kind, word, other } = planned
  if (kind === 'riddle') return readRiddle(item, planned, limits)
  if (kind === 'reply') return readReply(item, planned, limits)
  if (kind === 'mystery') return readMystery(item, planned, limits)
  const words = readSentence(item.words, limits.sentence)
  if (!words || !isText(item.en) || count(words, word.word) !== 1)
    return undefined
  const shared = {
    word: marked(word),
    sentence: write(words),
    en: item.en.trim(),
  }
  if (kind === 'listen')
    return words.filter(({ pinyin }) => pinyin).length >= MIN_HEARD_WORDS
      ? { ...shared, kind }
      : undefined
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
      ? {
          ...shared,
          kind,
          right: writeWord(replaced),
          odd: writeWord(odd),
          ...readWhy(item.swap.why),
        }
      : undefined
  }
  if (kind === 'duel')
    return other && count(words, other.word) === 0
      ? {
          ...shared,
          kind,
          wrong: [marked(other)],
          ...readWhys([[other.word, item.why]]),
        }
      : undefined
  const wrong = readWrong(item.wrong, word.word)
  return wrong && { ...shared, kind, wrong, ...whysOfWords(item.wrong) }
}

/** In the order of the plan, without what is unusable. */
export function parseMixedPractice(
  response: unknown,
  planned: PlannedQuestion[],
  difficulty: Difficulty = 'normal',
): MixedQuestion[] {
  const answer = isRecord(response) ? response : {}
  const items = listOf(answer.questions).filter(isRecord)
  let written = 0
  const questions = planned.flatMap((question, id) => {
    if (question.ready) return question.ready
    const listed = items.find((other) => other.id === id)
    // AI sometimes puts the story among the questions
    const item =
      question.kind === 'mystery' ? (answer.mystery ?? listed) : listed
    const read = isRecord(item) ? readQuestion(item, question, LIMITS[difficulty]) : undefined
    if (read) written += 1
    return read ?? []
  })
  if (!written) throw unexpectedFormat()
  return questions
}
