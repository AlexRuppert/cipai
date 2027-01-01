// The training of measure words: which ones a round is about, and its steps.
import { chooseForRound, isLearned, shuffle } from '../training/certainty'
import type { WithAnswers } from '../training/choices'
import {
  GENERAL,
  MEASURE_WORDS,
  type MeasuredNoun,
  type MeasureWord,
} from './measure-words'

export const WORDS_PER_ROUND = 5
export const KEPT_ANSWERS = 5
const OPTIONS = 4
/** New ones are shown and asked in small groups, as five at once are too many. */
const NEW_AT_ONCE = 2
/** Of the second questions, so that about a third of all are reversed. */
const REVERSED = 0.65
/** How often 个 is offered where it is wrong: it is the habit to break, but must not give itself away. */
const WITH_GENERAL = 2 / 3
/** Of the easiest nouns, one is taken by chance, so that rounds differ. */
const EASIEST = 5

export type MeasureStep = { measure: MeasureWord } & (
  | { kind: 'look'; examples: MeasuredNoun[] }
  | { kind: 'measure'; noun: MeasuredNoun; options: MeasureWord[] }
  | { kind: 'noun'; noun: MeasuredNoun; options: MeasuredNoun[] }
)
export type MeasureQuestion = Exclude<MeasureStep, { kind: 'look' }>

const homes = new Map(
  MEASURE_WORDS.flatMap((measure) =>
    measure.nouns.map((noun) => [noun, measure] as const),
  ),
)
/** The most usual measure word of a noun. */
export const measureOf = (noun: MeasuredNoun) => homes.get(noun)!

/** Whether both can be said together. */
export const fits = (measure: MeasureWord, noun: MeasuredNoun) =>
  measure === measureOf(noun) || noun.also.includes(measure.text)

/** "一条裤子", marked as the sentences of the grammar. */
export const phraseOf = (noun: MeasuredNoun) => {
  const { text, pinyin } = measureOf(noun)
  return `一|yi1|number ${text}|${pinyin}|measure word ${noun.text}|${noun.pinyin}|noun`
}

export const countLearned = ({ answers }: WithAnswers) =>
  MEASURE_WORDS.filter(({ text }) => isLearned(answers[text])).length

/** Nouns that the user has met first, then the easiest. */
function inOrder(
  nouns: MeasuredNoun[],
  isOwn: (noun: MeasuredNoun) => boolean,
  random: () => number,
): MeasuredNoun[] {
  const others = nouns.filter((noun) => !isOwn(noun))
  return [
    ...shuffle(nouns.filter(isOwn), random),
    ...shuffle(others.slice(0, EASIEST), random),
    ...others.slice(EASIEST),
  ]
}

/** Those easily confused with it first, the others by chance. */
function othersThan(measure: MeasureWord, random: () => number) {
  const isAlike = ({ text }: MeasureWord) => !!measure.alike?.includes(text)
  const others = MEASURE_WORDS.filter(
    (other) => other !== measure && other.text !== GENERAL,
  )
  return [
    ...shuffle(others.filter(isAlike), random),
    ...shuffle(
      others.filter((other) => !isAlike(other)),
      random,
    ),
  ]
}

function askMeasure(
  measure: MeasureWord,
  noun: MeasuredNoun,
  random: () => number,
): MeasureStep {
  const general = MEASURE_WORDS.filter(
    (other) =>
      other.text === GENERAL && !fits(other, noun) && random() < WITH_GENERAL,
  )
  const wrong = othersThan(measure, random).filter(
    (other) => !fits(other, noun),
  )
  const options = [measure, ...general, ...wrong].slice(0, OPTIONS)
  return { kind: 'measure', measure, noun, options: shuffle(options, random) }
}

function askNoun(
  measure: MeasureWord,
  noun: MeasuredNoun,
  isOwn: (noun: MeasuredNoun) => boolean,
  random: () => number,
): MeasureStep {
  // each from another one, as two of the same kind would give themselves away
  const wrong = othersThan(measure, random).flatMap(
    ({ nouns }) =>
      inOrder(
        nouns.filter((other) => !fits(measure, other)),
        isOwn,
        random,
      )[0] ?? [],
  )
  const options = [noun, ...wrong].slice(0, OPTIONS)
  return { kind: 'noun', measure, noun, options: shuffle(options, random) }
}

/** New ones are shown first and soon asked. Each is asked a second time at the end, with another noun. */
export function planRound(
  training: WithAnswers,
  isOwn: (noun: MeasuredNoun) => boolean,
  random: () => number = Math.random,
): MeasureStep[] {
  const { answers } = training
  const chosen = chooseForRound(
    MEASURE_WORDS,
    ({ text }) => answers[text],
    WORDS_PER_ROUND,
    random,
  ).map((measure) => ({
    measure,
    nouns: inOrder(measure.nouns, isOwn, random),
  }))
  const steps: MeasureStep[] = []
  for (let i = 0; i < chosen.length; i += NEW_AT_ONCE) {
    const group = chosen.slice(i, i + NEW_AT_ONCE)
    for (const { measure, nouns } of group)
      if (!answers[measure.text]?.length)
        steps.push({ kind: 'look', measure, examples: nouns.slice(0, 3) })
    for (const { measure, nouns } of shuffle(group, random))
      steps.push(askMeasure(measure, nouns[0]!, random))
  }
  return [
    ...steps,
    ...shuffle(chosen, random).map(({ measure, nouns }) =>
      random() < REVERSED
        ? askNoun(measure, nouns[1]!, isOwn, random)
        : askMeasure(measure, nouns[1]!, random),
    ),
  ]
}
