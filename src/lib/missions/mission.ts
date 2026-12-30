import { isHanzi } from '@/lib/dictionary/pinyin'
import { stripPunctuation } from '@/lib/dictionary/dictionary'
import { readWords, type MarkedWord } from '@/lib/grammar/grammar'
import { isRecord, isText } from '@/lib/llm/checks'
import { omit } from 'radashi'
import type { SuggestedWord } from '@/lib/word-lists/suggested-words'

/** So many answers a role-play has at most. */
export const MAX_ANSWERS = 6
export const MAX_ANSWER_LENGTH = 100
export const SAVED_MISSIONS = 5
/** The most useful words of a situation come first, and all of them are sent with each answer. */
export const MISSION_WORDS = 40

/** What to reach, and with whom. */
export interface MissionGoal {
  goal: string
  /** Such as "the waiter". */
  partner: string
}

/** Chinese with pinyin, for `readWords`. */
interface Line {
  zh: string
  en: string
}
export interface DialogueLine extends Line {
  isPartner: boolean
}
export interface PartnerLine extends Line {
  /** What the user could say next, in English. */
  hint?: string
  /** The talk ends with it. */
  isLast?: boolean
}

/** What the partner said, and the answer of the user, once there is one. */
export interface Exchange {
  partner: PartnerLine
  said?: string
  /** Speech recognition wrote it down. */
  isSpoken?: boolean
}

export interface Correction {
  said: string
  better: string
  why: string
}
export interface MissionReview {
  corrections: Correction[]
  /** Words that the user did not have. */
  lacking: SuggestedWord[]
}

export interface Mission extends MissionGoal {
  id: string
  situation: string
  /** What AI gets with each request, so that it need not be loaded again. */
  level: string
  known: string
  words: SuggestedWord[]
  dialogue: DialogueLine[]
  /** With the first line of the partner from the start. */
  talk: Exchange[]
  /** The role-play has begun. */
  isStarted?: boolean
  /** The user answers with the microphone. */
  hasMicrophone?: boolean
  review?: MissionReview
}

export const stepOf = ({ review, isStarted }: Mission) =>
  review ? 'result' : isStarted ? 'talk' : 'dialogue'

export const answersOf = ({ talk }: Mission): number =>
  talk.filter(({ said }) => said !== undefined).length

/** Whose turn it is; `over` once the partner ended the talk. */
export function turnOf({ talk }: Mission): 'user' | 'partner' | 'over' {
  const last = talk.at(-1)
  if (last?.said !== undefined) return 'partner'
  return last?.partner.isLast ? 'over' : 'user'
}

/** The mission stays as it is unless the user may answer. */
export function withAnswer(
  mission: Mission,
  said: string,
  isSpoken: boolean,
): Mission {
  const text = said.trim().slice(0, MAX_ANSWER_LENGTH)
  if (!text || turnOf(mission) !== 'user') return mission
  const last = mission.talk.at(-1)!
  const answered = { ...last, said: text, ...(isSpoken && { isSpoken }) }
  return { ...mission, talk: [...mission.talk.slice(0, -1), answered] }
}

/** After the last answer the talk ends, whatever AI says. */
export function withReply(mission: Mission, partner: PartnerLine): Mission {
  if (turnOf(mission) !== 'partner') return mission
  const isLast = partner.isLast || answersOf(mission) >= MAX_ANSWERS
  const reply = { ...partner, ...(isLast && { isLast }) }
  return { ...mission, talk: [...mission.talk, { partner: reply }] }
}

/** The same mission from the start of the role-play, as a new one. */
export const playAgain = (mission: Mission, id: string): Mission => ({
  ...omit(mission, ['review']),
  id,
  isStarted: true,
  talk: mission.talk.slice(0, 1).map(({ partner }) => ({ partner })),
})

/** Changes it in the list, or adds it as the newest. */
export const putMission = (
  missions: readonly Mission[],
  mission: Mission,
): Mission[] =>
  (missions.some(({ id }) => id === mission.id)
    ? missions.map((other) => (other.id === mission.id ? mission : other))
    : [mission, ...missions]
  ).slice(0, SAVED_MISSIONS)

/** All Chinese by AI in it, as marked text. */
export const chineseOf = ({ dialogue, talk }: Mission): string =>
  [...dialogue, ...talk.map(({ partner }) => partner)]
    .map(({ zh }) => zh)
    .join(' ')

export const wordsOf = (marked: string): MarkedWord[] =>
  readWords(marked).filter(({ pinyin }) => pinyin)

type Reading = { char: string; pinyin: string }

function createSoundCheck(readings: Reading[]) {
  const sounds = new Map<string, Set<string>>()
  for (const { char, pinyin } of readings) {
    const known = sounds.get(char) ?? new Set()
    sounds.set(char, known.add(pinyin.replaceAll(/\d/g, '')))
  }
  const soundsOf = (char: string) => sounds.get(char) ?? new Set<string>()
  const isAlike = (a: string, b = '') =>
    a === b || !soundsOf(a).isDisjointFrom(soundsOf(b))
  return (a: string[], b: string[]) =>
    a.length === b.length && a.every((char, index) => isAlike(char, b[index]))
}

const charactersOf = (text: string) => [...stripPunctuation(text)]

/** The characters of which `withoutMisheard` needs the readings. */
export const charactersToCompare = (
  { corrections, lacking }: MissionReview,
  spoken: string[],
): string[] => [
  ...new Set(
    [
      ...corrections.flatMap(({ said, better }) => [said, better]),
      ...lacking.map(({ charText }) => charText),
      ...spoken,
    ]
      .flatMap(charactersOf)
      .filter(isHanzi),
  ),
]

export const spokenAnswers = ({ talk }: Mission): string[] =>
  talk.flatMap(({ said, isSpoken }) => (said && isSpoken ? said : []))

/**
 * Speech recognition may write 不拉 for 不辣. What sounds the same was said right, so it is neither
 * corrected nor lacking.
 */
export function withoutMisheard(
  { corrections, lacking }: MissionReview,
  spoken: string[],
  readings: Reading[],
): MissionReview {
  const soundsSame = createSoundCheck(readings)
  const answers = spoken.map(charactersOf)
  const wasSaid = (text: string) => {
    const chars = charactersOf(text)
    return answers.some((answer) =>
      answer.some((_, from) =>
        soundsSame(chars, answer.slice(from, from + chars.length)),
      ),
    )
  }
  const isSpoken = (said: string) =>
    spoken.some((answer) =>
      stripPunctuation(answer).includes(stripPunctuation(said)),
    )
  return {
    corrections: corrections.filter(
      ({ said, better }) =>
        !isSpoken(said) ||
        !soundsSame(charactersOf(said), charactersOf(better)),
    ),
    lacking: lacking.filter(({ charText }) => !wasSaid(charText)),
  }
}

const areAll = <T>(value: unknown, isOne: (item: unknown) => item is T) =>
  Array.isArray(value) && value.every(isOne)

const isLine = (value: unknown): value is Line =>
  isRecord(value) && isText(value.zh) && isText(value.en)
const isWord = (value: unknown): value is SuggestedWord =>
  isRecord(value) &&
  isText(value.charText) &&
  isText(value.pinyinText) &&
  isText(value.meaning)
const isExchange = (value: unknown): value is Exchange =>
  isRecord(value) &&
  isLine(value.partner) &&
  (value.said === undefined || isText(value.said))
const isCorrection = (value: unknown): value is Correction =>
  isRecord(value) &&
  isText(value.said) &&
  isText(value.better) &&
  isText(value.why)
const isReview = (value: unknown): value is MissionReview =>
  isRecord(value) &&
  areAll(value.corrections, isCorrection) &&
  areAll(value.lacking, isWord)

const isMission = (value: unknown): value is Mission =>
  isRecord(value) &&
  ['id', 'situation', 'goal', 'partner', 'level'].every((key) =>
    isText(value[key]),
  ) &&
  typeof value.known === 'string' &&
  areAll(value.words, isWord) &&
  areAll(value.dialogue, isLine) &&
  Array.isArray(value.talk) &&
  value.talk.length > 0 &&
  areAll(value.talk, isExchange) &&
  (value.review === undefined || isReview(value.review))

/** What the device stored. Damaged missions are left out. */
export const parseMissions = (stored: unknown): Mission[] =>
  Array.isArray(stored) ? stored.filter(isMission).slice(0, SAVED_MISSIONS) : []
