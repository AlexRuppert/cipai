import { MEANING_PARTS } from '@/lib/characters/meaning-parts'
import { KEPT_ANSWERS as KEPT_OF_PARTS } from '@/lib/characters/part-training'
import { KEPT_ANSWERS as KEPT_OF_CHARACTERS } from '@/lib/characters/training'
import { KEPT_DAYS } from '@/lib/grammar/results'
import { KEPT_ANSWERS as KEPT_OF_PAIR, PAIR_TEXT } from '@/lib/mix-ups/mix-ups'
import { KEPT_ANSWERS as KEPT_OF_TONES, SOUNDS } from '@/lib/tones/training'
import { CONTRAST_IDS } from '@/lib/listening/contrasts'
import { NUMBER_KINDS } from '@/lib/listening/numbers'
import { MEASURE_WORDS } from '@/lib/measure-words/measure-words'
import { KEPT_ANSWERS as KEPT_OF_MEASURE_WORDS } from '@/lib/measure-words/round'
import { MAX_ITEMS } from '@/lib/training/items'
import { HARD_KEY } from '@/lib/walking/words'
import { t, type Static } from 'elysia'
import { GrammarDto } from '../grammar/grammar.schema'
import { oneOf } from '../schema'

const choices = { isSoon: t.Boolean(), isLeftOut: t.Boolean() }
const result = t.Object({
  day: t.String({ pattern: '^\\d{4}-\\d\\d-\\d\\d$' }),
  isRight: t.Boolean(),
})
const pairAnswer = t.Object({
  ...result.properties,
  asked: t.String({ pattern: `^${PAIR_TEXT}$` }),
})

/** Everything about one item. Without answers and choices, there is nothing to keep. */
const item = t.Union([
  t.Object({
    training: t.Literal('characters'),
    // rare characters have two UTF-16 units
    item: t.String({ pattern: '^\\S{1,2}$' }),
    answers: t.Array(t.Boolean(), { maxItems: KEPT_OF_CHARACTERS }),
    ...choices,
  }),
  t.Object({
    training: t.Literal('parts'),
    item: oneOf(MEANING_PARTS.map(({ char }) => char) as [string, ...string[]]),
    answers: t.Array(t.Boolean(), { maxItems: KEPT_OF_PARTS }),
    ...choices,
  }),
  t.Object({
    training: t.Literal('measure-words'),
    item: oneOf(MEASURE_WORDS.map(({ text }) => text) as [string, ...string[]]),
    answers: t.Array(t.Boolean(), { maxItems: KEPT_OF_MEASURE_WORDS }),
    ...choices,
  }),
  t.Object({
    training: oneOf(['hear', 'speak']),
    item: oneOf([...SOUNDS] as [string, ...string[]]),
    answers: t.Array(t.Boolean(), { maxItems: KEPT_OF_TONES }),
    ...choices,
  }),
  t.Object({
    training: oneOf(['sounds', 'say-sounds']),
    item: oneOf(CONTRAST_IDS as [string, ...string[]]),
    answers: t.Array(t.Boolean(), { maxItems: KEPT_OF_TONES }),
    ...choices,
  }),
  t.Object({
    training: oneOf(['numbers', 'say-numbers']),
    item: oneOf([...NUMBER_KINDS] as [string, ...string[]]),
    answers: t.Array(t.Boolean(), { maxItems: KEPT_OF_TONES }),
    ...choices,
  }),
  t.Object({
    training: t.Literal('grammar'),
    item: GrammarDto.pointId,
    answers: t.Array(result, { maxItems: KEPT_DAYS }),
    ...choices,
  }),
  t.Object({
    training: t.Literal('walking'),
    item: t.String({ pattern: HARD_KEY }),
    // a word is marked or not
    answers: t.Array(t.Boolean(), { maxItems: 0 }),
    ...choices,
  }),
  t.Object({
    training: t.Literal('mix-ups'),
    item: t.String({ pattern: `^${PAIR_TEXT}\\|${PAIR_TEXT}$` }),
    answers: t.Array(pairAnswer, { maxItems: KEPT_OF_PAIR }),
    ...choices,
  }),
])

export const TrainingDto = {
  item,
  input: {
    put: t.Object({
      items: t.Array(item, { minItems: 1, maxItems: MAX_ITEMS }),
    }),
  },
} as const
export namespace TrainingDto {
  export type Item = Static<typeof TrainingDto.item>
}
