import { confusedFirst } from '../mix-ups/mix-ups'
import {
  drawAll,
  levelOf,
  pickWeighted,
  shuffle,
  WEIGHTS,
} from '../training/certainty'
import {
  NO_CHOICES,
  onlyStrings,
  parseChoices,
  reasonOf,
  without,
  type Choices,
  type Reason,
  type TrainingGroup,
} from '../training/choices'
import { isSameReading } from '../suggestions/shared-characters'
import type { OwnCharacter, OwnReading, OwnWord } from './overview'
import { soundLikeness, type MetCharacter } from './roles'

/** What the device remembers. */
export interface CharacterTraining extends Choices {
  /** Whether the last answers to each character were right, the latest at the end. */
  answers: Record<string, boolean[]>
  /** Characters asked lately, the latest at the end. */
  recent: string[]
}

export const EMPTY_TRAINING: CharacterTraining = {
  answers: {},
  recent: [],
  ...NO_CHOICES,
}
export const KEPT_ANSWERS = 5
export const ROUND_LENGTH = 10
/** Those of three rounds. */
const KEPT_RECENT = 3 * ROUND_LENGTH

/** Whatever was stored, the result is usable. */
export function parseTraining(stored: string | null): CharacterTraining {
  try {
    const saved: Partial<Record<keyof CharacterTraining, unknown>> | null =
      JSON.parse(stored ?? 'null')
    const answers = Object.entries(saved?.answers ?? {}).filter(
      (entry): entry is [string, boolean[]] =>
        Array.isArray(entry[1]) &&
        entry[1].every((isRight) => typeof isRight === 'boolean'),
    )
    return {
      answers: Object.fromEntries(answers),
      recent: onlyStrings(saved?.recent),
      ...parseChoices(saved),
    }
  } catch {
    return EMPTY_TRAINING
  }
}

export function addAnswer(
  training: CharacterTraining,
  char: string,
  isRight: boolean,
): CharacterTraining {
  const { answers, recent, soon } = training
  const all = [...(answers[char] ?? []), isRight]
  return {
    ...training,
    soon: without(soon, char),
    answers: { ...answers, [char]: all.slice(-KEPT_ANSWERS) },
    recent: [...without(recent, char), char].slice(-KEPT_RECENT),
  }
}

export interface TrainingWord extends OwnWord {
  definitions: string[]
}

export interface TrainingCharacter extends OwnCharacter {
  readings: (OwnReading & { definitions: string[] })[]
  /** Easy to mix up with it, the most alike first. */
  lookalikes: string[]
  /** Null if nothing in it helps to read it. */
  family: SoundFamily | null
}

/** Why the user can tell how a character is read. */
export interface SoundFamily {
  /** The reading that the part hints at. */
  pinyin: string
  part: MetCharacter
  /** Another character with the part that the user has met, or the part itself. */
  relative: MetCharacter
  /** All readings of the character, none of which is a wrong answer. */
  allReadings: string[]
}

export type Question<T extends TrainingCharacter = TrainingCharacter> = {
  character: T
} & (
  | { kind: 'recall' }
  | {
      kind: 'gap'
      word: TrainingWord
      options: string[]
    }
  | {
      kind: 'lookalikes'
      reading: T['readings'][number]
      options: string[]
    }
  | {
      kind: 'sound'
      pinyin: string
      part: MetCharacter
      relative: MetCharacter
      /** Pinyin. */
      options: string[]
    }
)

const OPTIONS = 4
/** So that the rest of the word is not enough to recognize the meaning. */
const GAP_LENGTHS = [2, 3, 4]
/** In a gap, the others are characters that the user has to tell apart by meaning. */
const LOOKALIKES_IN_GAP = 1

interface Trainable {
  char: string
  isKnown: boolean
}

function isIn(
  group: TrainingGroup,
  { char, isKnown }: Trainable,
  { answers, leftOut }: CharacterTraining,
): boolean {
  if (leftOut.includes(char)) return false
  if (group === 'missed') return levelOf(answers[char]) === 'unsure'
  if (group === 'learning') return !isKnown
  if (group === 'new') return !answers[char]?.length
  return true
}

/** How many characters each group has. */
export function countGroups(
  characters: Trainable[],
  training: CharacterTraining,
): Record<TrainingGroup, number> {
  const count = (group: TrainingGroup) =>
    characters.filter((character) => isIn(group, character, training)).length
  return {
    all: count('all'),
    missed: count('missed'),
    learning: count('learning'),
    new: count('new'),
  }
}

/** The chosen group, or all characters while nothing is in it. */
export const usedGroup = (
  characters: Trainable[],
  training: CharacterTraining,
): TrainingGroup =>
  characters.some((character) => isIn(training.group, character, training))
    ? training.group
    : 'all'

/** Ask before the round, because the answers change it. */
export const reasonFor = (
  { char, isKnown }: Trainable,
  training: CharacterTraining,
): Reason => reasonOf(char, training, isKnown)

/** Which characters a round asks, all of whose words were reviewed or marked as known. */
export function chooseCharacters<T extends Trainable>(
  reviewed: T[],
  training: CharacterTraining,
  random: () => number = Math.random,
): T[] {
  const { answers, recent, soon } = training
  const chosen = soon
    .flatMap((char) => reviewed.find((c) => c.char === char) ?? [])
    .slice(0, ROUND_LENGTH)
  const missing = ROUND_LENGTH - chosen.length

  const group = usedGroup(reviewed, training)
  const others = reviewed.filter(
    (character) =>
      !soon.includes(character.char) && isIn(group, character, training),
  )
  const left = new Set(others.filter(({ char }) => !recent.includes(char)))
  // with few characters, those asked longest ago come again
  const again = others
    .filter(({ char }) => recent.includes(char))
    .toSorted((a, b) => recent.indexOf(a.char) - recent.indexOf(b.char))
  for (const character of again) {
    if (left.size >= missing) break
    left.add(character)
  }

  const weightOf = ({ char, isKnown }: T) =>
    WEIGHTS[levelOf(answers[char])] * (isKnown ? 1 : 2)
  while (chosen.length < ROUND_LENGTH && left.size) {
    const character = pickWeighted([...left], weightOf, random)
    left.delete(character)
    chosen.push(character)
  }

  return chosen
}

/** What decides whether a wrong answer is really wrong. */
export interface Library {
  /** The characters of all words. */
  chars: string[]
  /** All words. */
  texts: ReadonlySet<string>
  /** Pinyin of characters to choose from. */
  sounds: string[]
  /** What the user confused with a character, which may be whole words. */
  confusedWith?: (char: string) => string[]
}

/** A question for each character, of all kinds in turn as far as the characters allow. */
export function askAbout<T extends TrainingCharacter>(
  characters: T[],
  words: ReadonlyMap<number, TrainingWord>,
  library: Library,
  random: () => number = Math.random,
): Question<T>[] {
  const uses = { recall: 0, gap: 0, lookalikes: 0, sound: 0 }
  return characters.map((character) => {
    const possible = shuffle(
      [
        { character, kind: 'recall' as const },
        askGap(character, words, library, random),
        askLookalikes(character, library, random),
        askSound(character, library, random),
      ].filter((question) => question !== null),
      random,
    )
    const question = possible.reduce((best, other) =>
      uses[other.kind] < uses[best.kind] ? other : best,
    )
    uses[question.kind]++
    return question
  })
}

function askGap<T extends TrainingCharacter>(
  character: T,
  words: ReadonlyMap<number, TrainingWord>,
  library: Library,
  random: () => number,
): Question<T> | null {
  const { chars, texts } = library
  const { char, lookalikes } = character
  const fitting = character.readings
    .flatMap(({ wordIds }) => wordIds)
    .flatMap((id) => words.get(id) ?? [])
    .filter(
      ({ charText, isReviewed, definitions }) =>
        isReviewed &&
        definitions.length > 0 &&
        /^\p{Script=Han}+$/u.test(charText) &&
        GAP_LENGTHS.includes(charText.length),
    )
  const [word] = shuffle(fitting, random)
  if (!word) return null

  const isWrong = (other: string) =>
    !word.charText.includes(other) &&
    !texts.has(word.charText.replaceAll(char, other))
  const confused = confusedChars(char, library).filter(isWrong)
  const alike = lookalikes.filter(isWrong)
  const others: string[] = []
  // a library has thousands of characters, of which the first ones nearly always fit
  for (const other of drawAll(chars, random)) {
    if (isWrong(other) && !lookalikes.includes(other)) others.push(other)
    if (others.length === OPTIONS - 1) break
  }
  const wrong = confusedFirst(confused, [
    ...alike.slice(0, LOOKALIKES_IN_GAP),
    ...others,
    ...alike.slice(LOOKALIKES_IN_GAP),
  ]).slice(0, OPTIONS - 1)
  if (wrong.length < OPTIONS - 1) return null
  const options = shuffle([char, ...wrong], random)
  return { character, kind: 'gap', word, options }
}

/** One of them may be a word that was confused with the character. */
const confusedChars = (char: string, { confusedWith }: Library) =>
  (confusedWith?.(char) ?? []).filter((text) => [...text].length === 1)

function askLookalikes<T extends TrainingCharacter>(
  character: T,
  library: Library,
  random: () => number,
): Question<T> | null {
  const { char, lookalikes } = character
  const reading = character.readings.find((r) => r.definitions.length)
  if (!reading || lookalikes.length < OPTIONS - 1) return null
  const wrong = confusedFirst(
    confusedChars(char, library),
    shuffle(lookalikes, random),
  ).slice(0, OPTIONS - 1)
  const options = shuffle([char, ...wrong], random)
  return { character, kind: 'lookalikes', reading, options }
}

function askSound<T extends TrainingCharacter>(
  character: T,
  { sounds }: Library,
  random: () => number,
): Question<T> | null {
  if (!character.family) return null
  const { pinyin, part, relative, allReadings } = character.family
  const wrong: string[] = []
  const candidates = shuffle(sounds, random)
    .filter((other) => !other.endsWith('5'))
    // the part alone should not give the answer away
    .toSorted(
      (a, b) =>
        Number(!!soundLikeness(b, pinyin)) - Number(!!soundLikeness(a, pinyin)),
    )
  for (const other of candidates) {
    // another tone alone would be a question about tones
    const isClear = [pinyin, ...wrong].every(
      (taken) => soundLikeness(other, taken) !== 'same',
    )
    if (isClear && !allReadings.some((r) => isSameReading(r, other)))
      wrong.push(other)
    if (wrong.length === OPTIONS - 1) break
  }
  if (wrong.length < OPTIONS - 1) return null
  const options = shuffle([pinyin, ...wrong], random)
  return { character, kind: 'sound', pinyin, part, relative, options }
}

/** The word with a gap for the character, in pieces. */
export const splitAtGap = ({ charText }: { charText: string }, char: string) =>
  [...charText].map((c) => (c === char ? null : c))
