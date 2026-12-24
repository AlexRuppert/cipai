import { heardTones, type Tone, type TonedWord } from './tones'

/** The tones of a word as they are heard: "3" alone, "2-4" as a pair. */
export type Sound = string

/** No 3-3: of two third tones, the first is spoken as a second one. */
export const PAIRS: Sound[] = [1, 2, 3, 4].flatMap((first) =>
  [1, 2, 3, 4, 5]
    .map((second) => `${first}-${second}`)
    .filter((pair) => pair !== '3-3'),
)
export const SINGLES: Sound[] = ['1', '2', '3', '4']
const SOUNDS = new Set([...SINGLES, ...PAIRS])

export const toSound = (tones: Tone[]): Sound => tones.join('-')
export const toTones = (sound: Sound) => sound.split('-').map(Number) as Tone[]

export function soundOf(word: TonedWord): Sound | null {
  const tones = heardTones(word)
  return tones && toSound(tones)
}

/** What the device remembers. */
export interface Training {
  /** Whether the last answers to each sound were right, the latest at the end. */
  answers: Record<Sound, boolean[]>
  /** Words heard lately, the latest at the end. */
  recentIds: number[]
}

export const EMPTY_TRAINING: Training = { answers: {}, recentIds: [] }
const KEPT_ANSWERS = 8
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
    return {
      answers: Object.fromEntries(answers),
      recentIds: recentIds.filter((id) => typeof id === 'number'),
    }
  } catch {
    return EMPTY_TRAINING
  }
}

export function addAnswer(
  { answers, recentIds }: Training,
  { id, sound, isRight }: { id: number; sound: Sound; isRight: boolean },
): Training {
  const all = [...(answers[sound] ?? []), isRight]
  return {
    answers: { ...answers, [sound]: all.slice(-KEPT_ANSWERS) },
    recentIds: [...recentIds.filter((other) => other !== id), id].slice(
      -KEPT_WORDS,
    ),
  }
}

export type Certainty = 'new' | 'learning' | 'unsure' | 'certain'

const JUDGED_ANSWERS = 5

/** From the last five answers, so that it changes soon in both directions. */
export function certaintyOf(answers: boolean[] = []): Certainty {
  const last = answers.slice(-JUDGED_ANSWERS)
  const wrong = last.filter((isRight) => !isRight).length
  if (!last.length) return 'new'
  if (wrong >= 2) return 'unsure'
  const isCertain =
    last.length >= JUDGED_ANSWERS - 1 + wrong && last.at(-1) === true
  return isCertain ? 'certain' : 'learning'
}

/** How often a sound comes compared to others. A certain one still comes at times. */
const WEIGHTS: Record<Certainty, number> = {
  unsure: 6,
  learning: 3,
  new: 2,
  certain: 0.5,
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

/** The words of a round: single ones first, then pairs, the uncertain ones more often. */
export function chooseRound<T extends TrainingWord>(
  words: T[],
  { answers, recentIds }: Training,
  random: () => number = Math.random,
): T[] {
  const bySound = Map.groupBy(words, soundOf)
  const chosen = new Set<T>()

  const take = (sounds: Sound[], count: number) => {
    const uses = new Map<Sound, number>()
    const left = new Set(sounds)
    while (count > 0 && left.size > 0) {
      const sound = pickWeighted(
        [...left],
        // a second word of the same sound should be rarer than others
        (s) => WEIGHTS[certaintyOf(answers[s])] / ((uses.get(s) ?? 0) ? 4 : 1),
        random,
      )
      const word = pickWord(
        (bySound.get(sound) ?? []).filter((w) => !chosen.has(w)),
        recentIds,
        random,
      )
      const used = (uses.get(sound) ?? 0) + 1
      uses.set(sound, used)
      if (!word || used === MAX_PER_SOUND) left.delete(sound)
      if (!word) continue
      chosen.add(word)
      count--
    }
  }

  take(
    SINGLES.filter((sound) => certaintyOf(answers[sound]) !== 'certain'),
    MAX_SINGLES,
  )
  const singles = [...chosen]
  take(PAIRS, ROUND_LENGTH - singles.length)
  return [...singles, ...shuffle([...chosen].slice(singles.length), random)]
}

function pickWeighted<T>(
  items: T[],
  weightOf: (item: T) => number,
  random: () => number,
): T {
  let point = random() * items.reduce((sum, item) => sum + weightOf(item), 0)
  return items.find((item) => (point -= weightOf(item)) < 0) ?? items.at(-1)!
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

export function shuffle<T>(items: T[], random: () => number = Math.random) {
  return items
    .map((item) => ({ item, order: random() }))
    .toSorted((a, b) => a.order - b.order)
    .map(({ item }) => item)
}

const syllableOf = (word: TonedWord) => word.pinyinText.replace(/\d$/, '')

/**
 * A real word with the tones that were chosen by mistake, to compare it with the right one.
 * Speech synthesis can say words, but not any syllable in any tone.
 */
export function findExample<T extends TrainingWord>(
  sound: Sound,
  than: TonedWord,
  words: T[],
): T | undefined {
  const fitting = words.filter((word) => soundOf(word) === sound)
  return (
    fitting.find((word) => syllableOf(word) === syllableOf(than)) ??
    fitting.find(({ isOwn }) => isOwn) ??
    fitting[0]
  )
}
