// The training of common parts, such as 氵 for water: which ones a round is about, and its steps.
import {
  drawAll,
  levelOf,
  pickWeighted,
  shuffle,
  WEIGHTS,
} from '../training/certainty'
import { NO_CHOICES, parseChoices, type WithAnswers } from '../training/choices'
import { isNear, MEANING_PARTS, type MeaningPart } from './meaning-parts'

export const PARTS_PER_ROUND = 5
export const KEPT_ANSWERS = 5
const OPTIONS = 4
/** New parts are shown and asked in small groups, as five at once are too many. */
const NEW_AT_ONCE = 2
/** Right answers after which a part counts as learned: those of one round. */
const LEARNED_ANSWERS = 2

export const EMPTY_PART_TRAINING: WithAnswers = { answers: {}, ...NO_CHOICES }

export interface PartCharacter {
  char: string
  pinyin: string
  meaning: string
}

/** What the questions about a part are made of. */
export interface PartMaterial {
  char: string
  /** Characters that it explains, those of the user first. */
  examples: PartCharacter[]
  /** Characters that have nothing to do with it. */
  wrong: PartCharacter[]
}

export type PartStep = { part: MeaningPart; examples: PartCharacter[] } & (
  | { kind: 'look' }
  | { kind: 'meaning'; right: string; options: string[] }
  | { kind: 'character'; right: string; options: PartCharacter[] }
)
export type PartQuestion = Exclude<PartStep, { kind: 'look' }>

/** Whatever was stored, the result is usable. */
export function parsePartTraining(stored: string | null): WithAnswers {
  try {
    const saved = JSON.parse(stored ?? 'null')
    const answers = Object.entries(saved?.answers ?? {}).filter(
      (entry): entry is [string, boolean[]] =>
        Array.isArray(entry[1]) &&
        entry[1].every((isRight) => typeof isRight === 'boolean'),
    )
    return { answers: Object.fromEntries(answers), ...parseChoices(saved) }
  } catch {
    return EMPTY_PART_TRAINING
  }
}

export const addPartAnswer = (
  training: WithAnswers,
  part: string,
  isRight: boolean,
): WithAnswers => ({
  ...training,
  answers: {
    ...training.answers,
    [part]: [...(training.answers[part] ?? []), isRight].slice(-KEPT_ANSWERS),
  },
})

export const isLearned = (answers: boolean[] = []) =>
  answers.length >= LEARNED_ANSWERS &&
  answers.slice(-LEARNED_ANSWERS).every(Boolean)

export const countLearned = ({ answers }: WithAnswers) =>
  MEANING_PARTS.filter(({ char }) => isLearned(answers[char])).length

/** Those missed lately first, then new ones in their order, then others to refresh. */
export function chooseParts(
  { answers }: WithAnswers,
  random: () => number = Math.random,
): MeaningPart[] {
  const byLevel = Map.groupBy(MEANING_PARTS, ({ char }) =>
    levelOf(answers[char]),
  )
  const chosen = [
    ...shuffle(byLevel.get('unsure') ?? [], random),
    ...(byLevel.get('new') ?? []),
  ].slice(0, PARTS_PER_ROUND)
  const left = new Set(MEANING_PARTS.filter((part) => !chosen.includes(part)))
  while (chosen.length < PARTS_PER_ROUND && left.size) {
    const part = pickWeighted(
      [...left],
      ({ char }) => WEIGHTS[levelOf(answers[char])],
      random,
    )
    left.delete(part)
    chosen.push(part)
  }
  return chosen
}

function askMeaning(
  part: MeaningPart,
  examples: PartCharacter[],
  random: () => number,
): PartStep {
  const wrong = shuffle(
    MEANING_PARTS.filter((other) => other !== part && !isNear(other, part)),
    random,
  )
    .slice(0, OPTIONS - 1)
    .map(({ meaning }) => meaning)
  const options = shuffle([part.meaning, ...wrong], random)
  return { kind: 'meaning', part, examples, right: part.meaning, options }
}

function askCharacter(
  part: MeaningPart,
  { examples, wrong }: PartMaterial,
  random: () => number,
): PartStep[] {
  const [right] = drawAll(examples, random)
  const others = shuffle(wrong, random).slice(0, OPTIONS - 1)
  if (!right || others.length < OPTIONS - 1) return []
  const options = shuffle([right, ...others], random)
  return [{ kind: 'character', part, examples, right: right.char, options }]
}

/** New parts are shown first and soon asked. The characters come at the end, for all parts. */
export function planRound(
  parts: MeaningPart[],
  material: PartMaterial[],
  { answers }: WithAnswers,
  random: () => number = Math.random,
): PartStep[] {
  const byPart = new Map(material.map((entry) => [entry.char, entry]))
  const materialOf = ({ char }: MeaningPart) =>
    byPart.get(char) ?? { char, examples: [], wrong: [] }
  const steps: PartStep[] = []
  for (let i = 0; i < parts.length; i += NEW_AT_ONCE) {
    const group = parts.slice(i, i + NEW_AT_ONCE)
    const looks = group.filter(({ char }) => !answers[char]?.length)
    for (const part of looks)
      steps.push({ kind: 'look', part, examples: materialOf(part).examples })
    for (const part of shuffle(group, random))
      steps.push(askMeaning(part, materialOf(part).examples, random))
  }
  return [
    ...steps,
    ...shuffle(parts, random).flatMap((part) =>
      askCharacter(part, materialOf(part), random),
    ),
  ]
}
