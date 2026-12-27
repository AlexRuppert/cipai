import { FlashcardsApi } from '@/lib/api/flashcards'
import { onOtherUser } from '@/lib/auth/user-change'
import { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
import { MAX_NEW_WORDS } from '@/lib/grammar/own-sentences'
import { askMixedPractice } from '@/lib/llm/mixedPractice'
import {
  MIN_QUESTIONS,
  pickTheme,
  planRound,
  WORDS_IN_ROUND,
} from '@/lib/mixed-practice/plan'
import {
  allWords,
  joinSplitWords,
  possibleWords,
  putRound,
  textsToRead,
  withoutSynonyms,
  type MixedQuestion,
  type MixedRound,
} from '@/lib/mixed-practice/round'
import { parseRounds } from '@/lib/mixed-practice/saved-rounds'
import { withSaved } from '@/lib/mixed-practice/saved-sentences'
import { MIN_KNOWN_WORDS } from '@/lib/reader/text-wishes'
import { hasChineseVoice } from '@/lib/speech/tts'
import { writableRaw } from '@/lib/svelte.svelte'
import { llmApiKey } from './app'
import { loadOwnSentences } from './grammar-sentences'

const STORAGE_KEY = 'cipai.mixed-practice.v1'

interface Writing {
  isBusy?: boolean
  /** Asked without a key. */
  needsKey?: boolean
  error?: string
}

/** The last rounds, the newest first. Kept on this device only. */
export const mixedRounds = writableRaw<MixedRound[]>(read())
/** The round that AI writes; one at a time. */
export const roundWriting = writableRaw<Writing>({})
/** Changes with the user, so that nobody gets the round of another one. */
let owner = {}

onOtherUser(() => {
  owner = {}
  roundWriting.value = {}
  save([])
})

function read(): MixedRound[] {
  try {
    return parseRounds(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'))
  } catch {
    return []
  }
}

function save(rounds: MixedRound[]) {
  mixedRounds.value = rounds
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rounds))
  } catch (error) {
    console.warn('The round could not be saved', error)
  }
}

export const saveRound = (round: MixedRound) =>
  save(putRound(mixedRounds.value, round))

/** Forgets why there is no round. */
export function dismissRoundWriting() {
  if (!roundWriting.value.isBusy) roundWriting.value = {}
}

/** Costs the user tokens, so call it only for a tap. Undefined if there is no round. */
export async function writeRound(): Promise<MixedRound | undefined> {
  if (roundWriting.value.isBusy) return undefined
  if (!llmApiKey.value) {
    roundWriting.value = { needsKey: true }
    return undefined
  }
  const asked = owner
  roundWriting.value = { isBusy: true }
  try {
    const round = await ask()
    if (asked !== owner) return undefined
    roundWriting.value = {}
    saveRound(round)
    return round
  } catch (error) {
    if (asked === owner)
      roundWriting.value = {
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    return undefined
  }
}

async function ask(): Promise<MixedRound> {
  const [material, own, canHear] = await Promise.all([
    FlashcardsApi.getMixedPractice(),
    loadOwnSentences(),
    hasChineseVoice(),
  ])
  if (!material) throw new Error('Your words could not be loaded.')
  if (material.knownWords < MIN_KNOWN_WORDS)
    throw new Error(
      `This works once you know ${MIN_KNOWN_WORDS} words. You know ${material.knownWords} now.`,
    )
  if (material.words.length < WORDS_IN_ROUND)
    throw new Error(
      'There are too few words to practice now. Review what is due first.',
    )
  const theme = pickTheme(mixedRounds.value.map((round) => round.theme))
  const planned = withSaved(
    planRound(material.words, material.similar, canHear),
    mixedRounds.value,
    own ?? [],
  )
  const questions = await onlyFair(
    await askMixedPractice(theme, planned, material),
  )
  if (questions.length < MIN_QUESTIONS)
    throw new Error('Too few of the questions were usable. Try again.')
  return { id: crypto.randomUUID(), theme, questions, answers: [] }
}

const withoutTones = (pinyin: string) => pinyin.replaceAll(/[\s\d]/g, '')

/** AI may split words, use some that the user does not know, and offer a synonym as wrong. */
async function onlyFair(questions: MixedQuestion[]): Promise<MixedQuestion[]> {
  const words = new GrammarWords()
  await words.load(
    questions.flatMap((q) => [...allWords(q), ...possibleWords(q)]),
  )
  return questions
    .flatMap(
      (question) =>
        withoutSynonyms(
          question,
          (word) => words.entry(word)?.definitions ?? [],
        ) ?? [],
    )
    .map((question) =>
      joinSplitWords(question, (word) => {
        const entry = words.entry(word)
        return (
          !!entry &&
          withoutTones(entry.pinyinText) === withoutTones(word.pinyin)
        )
      }),
    )
    .filter((question) =>
      textsToRead(question).every(
        (text) => words.missing(text).length <= MAX_NEW_WORDS,
      ),
    )
}
