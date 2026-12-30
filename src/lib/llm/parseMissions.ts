import { stripPunctuation } from '@/lib/dictionary/dictionary'
import { joinWords, readWords } from '@/lib/grammar/grammar'
import {
  answersOf,
  MAX_ANSWERS,
  spokenAnswers,
  type Correction,
  type DialogueLine,
  type Mission,
  type MissionGoal,
  type MissionReview,
  type PartnerLine,
} from '@/lib/missions/mission'
import type { SuggestedWord } from '@/lib/word-lists/suggested-words'
import { listOf, readAiWord, readSentence, writeWords } from './ai-words'
import { isRecord, isText, unexpectedFormat } from './checks'

const GOALS = 3
const MAX_GOAL_LENGTH = 160
const MAX_PARTNER_LENGTH = 40
/** In characters. More than are asked for, as AI does not count well. */
const MAX_LINE_LENGTH = 50
const DIALOGUE = { min: 4, max: 10 }
const MAX_CORRECTIONS = 3
const MAX_LACKING = 5
/** Longer ones are sentences. */
const MAX_HANZI = 8

/** What AI needs to write or play a mission. */
export type MissionScene = Pick<
  Mission,
  'situation' | 'goal' | 'partner' | 'level' | 'known' | 'words'
>

export const goalsRequest = (
  situation: string,
  level: string,
  not: MissionGoal[] = [],
) => ({
  mission: 'goals',
  situation,
  level,
  ...(not.length && { not: not.map(({ goal }) => goal) }),
})

// What stays the same comes first, so that the provider can reuse it from its cache.
const sceneOf = ({
  situation,
  goal,
  partner,
  level,
  known,
  words,
}: MissionScene) => ({
  situation,
  goal,
  partner,
  level,
  known,
  words: words.map(({ charText }) => charText).join(' '),
})

export const dialogueRequest = (scene: MissionScene) => ({
  mission: 'dialogue',
  ...sceneOf(scene),
})

const talkOf = ({ talk }: Mission) =>
  talk.flatMap(({ partner, said }) => [
    `partner: ${joinWords(readWords(partner.zh))}`,
    ...(said === undefined ? [] : [`learner: ${said}`]),
  ])

export const turnRequest = (mission: Mission) => ({
  mission: 'turn',
  ...sceneOf(mission),
  talk: talkOf(mission),
  left: MAX_ANSWERS - answersOf(mission),
})

export const reviewRequest = (mission: Mission) => ({
  mission: 'review',
  goal: mission.goal,
  partner: mission.partner,
  level: mission.level,
  ...(spokenAnswers(mission).length && { spoken: true }),
  talk: talkOf(mission),
})

/** Empty if the situation is none. */
export function parseGoals(response: unknown): MissionGoal[] {
  if (!isRecord(response) || !Array.isArray(response.goals))
    throw unexpectedFormat()
  const goals = response.goals.flatMap((item) => {
    const [goal, partner] = listOf(item)
    return isText(goal) &&
      isText(partner) &&
      goal.length <= MAX_GOAL_LENGTH &&
      partner.length <= MAX_PARTNER_LENGTH
      ? { goal: goal.trim(), partner: partner.trim() }
      : []
  })
  if (response.goals.length && !goals.length) throw unexpectedFormat()
  return goals.slice(0, GOALS)
}

function readLine(value: unknown) {
  if (!isRecord(value) || !isText(value.en)) return undefined
  const words = readSentence(value.words, MAX_LINE_LENGTH)
  return words && { zh: writeWords(words), en: value.en.trim() }
}

function readPartnerLine(value: unknown): PartnerLine | undefined {
  const line = readLine(value)
  if (!line || !isRecord(value)) return undefined
  if (value.done === true) return { ...line, isLast: true }
  return { ...line, ...(isText(value.hint) && { hint: value.hint.trim() }) }
}

export function parseDialogue(response: unknown): {
  dialogue: DialogueLine[]
  opening: PartnerLine
} {
  const { lines, opening } = isRecord(response) ? response : {}
  const dialogue: DialogueLine[] = []
  for (const item of listOf(lines).slice(0, DIALOGUE.max)) {
    const line = readLine(item)
    // with a gap, what follows would make no sense
    if (!line || !isRecord(item)) break
    dialogue.push({ ...line, isPartner: item.by !== 'learner' })
  }
  const first = readPartnerLine(opening)
  if (dialogue.length < DIALOGUE.min || !first) throw unexpectedFormat()
  const { isLast: _, ...start } = first
  return { dialogue, opening: start }
}

export function parseTurn(response: unknown): PartnerLine {
  const line = readPartnerLine(response)
  if (!line) throw unexpectedFormat()
  return line
}

/** AI writes a word as a list, as it should, or sometimes with names. */
function readLacking(value: unknown): SuggestedWord[] {
  const word = readAiWord(
    isRecord(value) ? [value.zh, value.pinyin, value.meaning] : value,
  )
  return word?.pinyin && word.part && [...word.text].length <= MAX_HANZI
    ? [{ charText: word.text, pinyinText: word.pinyin, meaning: word.part }]
    : []
}

/** Without what the user did not say, and without changes of punctuation only. */
function readCorrection(value: unknown, answers: string[]): Correction[] {
  if (!isRecord(value)) return []
  const { said, better, why } = value
  if (!isText(said) || !isText(better) || !isText(why)) return []
  const [before, after] = [said, better].map(stripPunctuation)
  return before &&
    before !== after &&
    answers.some((answer) => stripPunctuation(answer).includes(before))
    ? [{ said: said.trim(), better: better.trim(), why: why.trim() }]
    : []
}

export function parseReview(
  response: unknown,
  { talk }: Pick<Mission, 'talk'>,
): MissionReview {
  if (
    !isRecord(response) ||
    !Array.isArray(response.corrections) ||
    !Array.isArray(response.lacking)
  )
    throw unexpectedFormat()
  const answers = talk.flatMap(({ said }) => said ?? [])
  const lacking = new Map(
    response.lacking.flatMap(readLacking).map((word) => [word.charText, word]),
  )
  return {
    corrections: response.corrections
      .flatMap((item) => readCorrection(item, answers))
      .slice(0, MAX_CORRECTIONS),
    lacking: [...lacking.values()].slice(0, MAX_LACKING),
  }
}
