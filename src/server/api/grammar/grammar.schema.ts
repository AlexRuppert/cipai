import catalogue from '@/assets/data/grammar/catalogue.json'
import {
  MAX_OWN_SENTENCES,
  OWN_SENTENCE_LIMITS,
} from '@/lib/grammar/own-sentences'
import { GrammarStates } from '@/lib/grammar/states'
import { t, type Static } from 'elysia'
import { oneOf } from '../schema'

const ids = catalogue.flatMap(({ points }) => points.map(({ id }) => id))
const pointId = oneOf(ids as [string, ...string[]])
const state = oneOf(GrammarStates)
const pointState = t.Object({ id: pointId, state })

const visible = (maxLength: number) => t.String({ pattern: '\\S', maxLength })
const wrongWord = t.String({
  pattern: '^[^\\s|]+\\|([a-z]+[1-5])+$',
  maxLength: OWN_SENTENCE_LIMITS.word,
})
/** What AI wrote for a point with the words of the user. */
const sentence = t.Object({
  point: pointId,
  // Hanzi with pinyin, as `readWords` reads it
  marked: t.String({
    pattern: '[^\\s|]\\|[a-z]+[1-5]',
    maxLength: OWN_SENTENCE_LIMITS.marked,
  }),
  en: visible(OWN_SENTENCE_LIMITS.en),
  gap: t.Optional(
    t.Object({
      word: visible(OWN_SENTENCE_LIMITS.word),
      wrong: t.Array(wrongWord, { minItems: 3, maxItems: 3 }),
    }),
  ),
})
const savedSentence = t.Composite([sentence, t.Object({ id: t.Integer() })])

export const GrammarDto = {
  pointId,
  state,
  sentence,
  input: {
    states: t.Object({
      changes: t.Array(
        t.Object({ id: pointId, state: t.Union([state, t.Null()]) }),
        { minItems: 1, maxItems: ids.length },
      ),
    }),
    sentences: t.Object({
      sentences: t.Array(sentence, {
        minItems: 1,
        maxItems: MAX_OWN_SENTENCES * 2,
      }),
    }),
  },
} as const

export namespace GrammarDto {
  export type PointState = Static<typeof pointState>
  export type Sentence = Static<typeof sentence>
  export type SavedSentence = Static<typeof savedSentence>
  export type Changes = Static<typeof GrammarDto.input.states>['changes']
}
