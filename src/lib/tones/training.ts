import {
  certaintyOf,
  levelOf,
  pickWeighted,
  shuffle,
  WEIGHTS,
  type Certainty,
} from '../training/certainty'
import {
  NO_CHOICES,
  parseChoices,
  reasonOf,
  without,
  type Choices,
  type Reason,
  type TrainingGroup,
} from '../training/choices'
import { tokenizePinyin } from '../dictionary/pinyin'
import { heardTones, TONE_NAMES, type Tone, type TonedWord } from './tones'

/** The tones of a word as they are heard: "3" alone, "2-4" as a pair. */
export type Sound = string

/** No 3-3: of two third tones, the first is spoken as a second one. */
export const PAIRS: Sound[] = [1, 2, 3, 4].flatMap((first) =>
  [1, 2, 3, 4, 5]
    .map((second) => `${first}-${second}`)
    .filter((pair) => pair !== '3-3'),
)
export const SINGLES: Sound[] = ['1', '2', '3', '4']
export const SOUNDS: ReadonlySet<Sound> = new Set([...SINGLES, ...PAIRS])

export const toSound = (tones: Tone[]): Sound => tones.join('-')

export function soundOf(word: TonedWord): Sound | null {
  const tones = heardTones(word)
  return tones && toSound(tones)
}

/** Such as "Third tone" or "2 – neutral". */
export function nameOfSound(sound: Sound): string {
  const tones = sound.split('-').map((tone) => Number(tone) as Tone)
  return tones.length === 1
    ? TONE_NAMES[tones[0]!]
    : tones.map((tone) => (tone === 5 ? 'neutral' : tone)).join(' – ')
}

/** What the device remembers. The choices are about sounds. */
export interface Training extends Choices {
  /** Whether the last answers to each sound were right, the latest at the end. */
  answers: Record<Sound, boolean[]>
  /** Words heard lately, the latest at the end. */
  recentIds: number[]
}

export const EMPTY_TRAINING: Training = {
  answers: {},
  recentIds: [],
  ...NO_CHOICES,
}
export const KEPT_ANSWERS = 8
const KEPT_WORDS = 80

/** Whatever was stored, the result is usable. */
export function parseTraining(stored: string | null): Training {
  try {
    const saved: Partial<Record<keyof Training, unknown>> | null = JSON.parse(
      stored ?? 'null',
    )
    const answers = Object.entries(saved?.answers ?? {}).filter(
      (entry): entry is [Sound, boolean[]] =>
        SOUNDS.has(entry[0]) &&
        Array.isArray(entry[1]) &&
        entry[1].every((isRight) => typeof isRight === 'boolean'),
    )
    const recentIds = Array.isArray(saved?.recentIds) ? saved.recentIds : []
    const choices = parseChoices(saved)
    return {
      answers: Object.fromEntries(answers),
      recentIds: recentIds.filter((id) => typeof id === 'number'),
      ...choices,
      soon: choices.soon.filter((sound) => SOUNDS.has(sound)),
      leftOut: choices.leftOut.filter((sound) => SOUNDS.has(sound)),
    }
  } catch {
    return EMPTY_TRAINING
  }
}

export function addAnswer(
  training: Training,
  { id, sound, isRight }: { id: number; sound: Sound; isRight: boolean },
): Training {
  const { answers, recentIds, soon } = training
  const all = [...(answers[sound] ?? []), isRight]
  return {
    ...training,
    soon: without(soon, sound),
    answers: { ...answers, [sound]: all.slice(-KEPT_ANSWERS) },
    recentIds: [...recentIds.filter((other) => other !== id), id].slice(
      -KEPT_WORDS,
    ),
  }
}

export const ROUND_LENGTH = 10
/** Single tones only warm up: words of two syllables are what is hard to hear. */
const MAX_SINGLES = 2
const MAX_PER_SOUND = 2

export interface TrainingWord extends TonedWord {
  id: number
  /** In the library of the user. */
  isOwn: boolean
}

function isIn(
  group: TrainingGroup,
  sound: Sound,
  { answers, leftOut }: Training,
): boolean {
  if (leftOut.includes(sound)) return false
  const level = levelOf(answers[sound])
  return group === 'all' || level === (group === 'missed' ? 'unsure' : group)
}

/** How many sounds each group has. */
export function countGroups(training: Training): Record<TrainingGroup, number> {
  const count = (group: TrainingGroup) =>
    [...SOUNDS].filter((sound) => isIn(group, sound, training)).length
  return {
    all: count('all'),
    missed: count('missed'),
    learning: count('learning'),
    new: count('new'),
  }
}

/** How well a sound is known, or that it is not asked. */
export type Level = Certainty | 'leftOut'

export const levelIn = ({ answers, leftOut }: Training, sound: Sound): Level =>
  leftOut.includes(sound) ? 'leftOut' : levelOf(answers[sound])

/** How many sounds are on each level; together all of them. */
export function summarize(training: Training): Record<Level, number> {
  const counts = { certain: 0, learning: 0, unsure: 0, new: 0, leftOut: 0 }
  for (const sound of SOUNDS) counts[levelIn(training, sound)] += 1
  return counts
}

const BEGINNER_ANSWERS = 10

/** Whether the screens still explain themselves. */
export const isBeginner = ({ answers }: Training): boolean =>
  Object.values(answers).flat().length < BEGINNER_ANSWERS

/** Ask before the round, because the answers change it. */
export const reasonFor = (sound: Sound, training: Training): Reason =>
  reasonOf(sound, training, certaintyOf(training.answers[sound]) === 'certain')

/**
 * The words of a round: single ones first, then pairs, the uncertain ones more often. Chosen
 * sounds are mixed with others, as nobody has to listen if only one answer is possible.
 */
export function chooseRound<T extends TrainingWord>(
  words: T[],
  training: Training,
  random: () => number = Math.random,
): T[] {
  const { answers, recentIds, group, soon } = training
  const bySound = Map.groupBy(words, soundOf)
  const uses = new Map<Sound, number>()
  const singles: T[] = []
  const pairs: T[] = []
  const missing = () => ROUND_LENGTH - singles.length - pairs.length

  /** Whether there was a word for it. */
  function add(sound: Sound): boolean {
    const chosen = SINGLES.includes(sound) ? singles : pairs
    const word = pickWord(
      (bySound.get(sound) ?? []).filter((w) => !chosen.includes(w)),
      recentIds,
      random,
    )
    if (!word) return false
    chosen.push(word)
    uses.set(sound, (uses.get(sound) ?? 0) + 1)
    return true
  }

  function take(sounds: Sound[], count: number, perSound: number) {
    const isLeft = (sound: Sound) => (uses.get(sound) ?? 0) < perSound
    const left = new Set(sounds.filter(isLeft))
    while (count > 0 && left.size > 0) {
      const sound = pickWeighted(
        [...left],
        // a second word of the same sound should be rarer than others
        (s) => WEIGHTS[levelOf(answers[s])] / (uses.has(s) ? 4 : 1),
        random,
      )
      const isAdded = add(sound)
      if (!isAdded || !isLeft(sound)) left.delete(sound)
      if (isAdded) count--
    }
  }

  for (const sound of soon) if (missing() > 0) add(sound)

  const isAllowed = (sound: Sound) => isIn('all', sound, training)
  const isWanted = (sound: Sound) => isIn(group, sound, training)
  const isUncertain = (sound: Sound) =>
    certaintyOf(answers[sound]) !== 'certain'
  const room = () => Math.min(MAX_SINGLES - singles.length, missing())
  take(
    SINGLES.filter((s) => isWanted(s) && isUncertain(s)),
    room(),
    1,
  )
  // with a single one alone, the user would know which it is
  if (singles.length === 1) take(SINGLES.filter(isAllowed), room(), 1)
  take(PAIRS.filter(isWanted), missing(), MAX_PER_SOUND)
  take(PAIRS.filter(isAllowed), missing(), MAX_PER_SOUND)
  // only if nearly all pairs are left out
  take(SINGLES.filter(isAllowed), missing(), MAX_PER_SOUND)
  return [...shuffle(singles, random), ...shuffle(pairs, random)]
}

/** One not heard lately, if possible from the library; else the one heard longest ago. */
function pickWord<T extends TrainingWord>(
  words: T[],
  recentIds: number[],
  random: () => number,
): T | undefined {
  const fresh = words.filter(({ id }) => !recentIds.includes(id))
  if (!fresh.length)
    return words.toSorted(
      (a, b) => recentIds.indexOf(a.id) - recentIds.indexOf(b.id),
    )[0]
  const own = fresh.filter(({ isOwn }) => isOwn)
  const choice = own.length ? own : fresh
  return choice[Math.floor(random() * choice.length)]
}

const syllablesOf = ({ pinyinText }: TonedWord) =>
  tokenizePinyin(pinyinText.toLowerCase()).map((s) => s.replace(/\d$/, ''))

/** How many syllables two words share in the same place, apart from the tones. */
function countShared(word: TonedWord, other: TonedWord): number {
  const others = syllablesOf(other)
  return syllablesOf(word).filter((syllable, i) => syllable === others[i])
    .length
}

/**
 * A real word with the tones that were chosen by mistake, to compare it with the right one:
 * best with the same syllables, then with one of them, then from the library. Speech
 * synthesis can say words, but not any syllable in any tone.
 */
export function findExample<T extends TrainingWord>(
  sound: Sound,
  than: TonedWord,
  words: T[],
): T | undefined {
  return words
    .filter((word) => soundOf(word) === sound)
    .map((word) => ({ word, shared: countShared(word, than) }))
    .toSorted(
      (a, b) =>
        b.shared - a.shared || Number(b.word.isOwn) - Number(a.word.isOwn),
    )[0]?.word
}

/** What the dictionary has for the syllables of a round, in any tones. */
export interface Sounds {
  /** Pinyin of all words with the same syllables, also of those that are not asked. */
  written: string[]
  /** Characters with one reading only, so that a voice says them in this tone. */
  chars: { char: string; pinyin: string }[]
}

export interface Comparison {
  /** What a voice has to say. */
  charText: string
  pinyinText: string
  /** The characters only stand for sounds, because there is no fitting word. */
  isMadeUp: boolean
  /** Whether the dictionary has such a word nevertheless, which cannot be compared fairly. */
  isWritten: boolean
}

/**
 * What the wrong answer sounds like: a word with the same syllables, else these syllables
 * without a meaning, else a less similar word.
 */
export function compareWith<T extends TrainingWord>(
  sound: Sound,
  than: TonedWord,
  words: T[],
  { written, chars }: Sounds,
): Comparison | undefined {
  const syllables = syllablesOf(than)
  const example = findExample(sound, than, words)
  const real = example && { ...example, isMadeUp: false, isWritten: true }
  if (example && countShared(example, than) === syllables.length) return real

  const tones = sound.split('-')
  // a neutral tone needs a real ending, and two third tones are never spoken
  if (tones.includes('5') || sound === '3-3') return real
  const spoken = syllables.map((syllable, i) => `${syllable}${tones[i]}`)
  const found = spoken.map(
    (p) => chars.find(({ pinyin }) => pinyin === p)?.char,
  )
  if (found.some((char) => !char)) return real
  const pinyinText = spoken.join('')
  return {
    charText: found.join(''),
    pinyinText,
    isMadeUp: true,
    isWritten: written.includes(pinyinText),
  }
}
