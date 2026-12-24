import { t, type Static } from 'elysia'
import { PhraseDto } from '../dictionary/phrases/phrases.schema'

const suggestion = t.Composite([
  PhraseDto.output.get,
  t.Object({
    /** Characters the user knows, each with a word they know it from. */
    known: t.Array(t.Object({ char: t.String(), word: t.String() })),
    /** The one new character, or the whole word if nothing of it is known. */
    newText: t.String(),
  }),
])

export const SuggestionsDto = {
  input: {
    character: t.Object({
      char: t.String({ minLength: 1, maxLength: 2 }),
      pinyin: t.String({ minLength: 1, maxLength: 10 }),
      /** Also the character as a word of its own. */
      withItself: t.Optional(t.Boolean()),
    }),
    skipped: t.Object({ phraseId: t.Integer(), isSkipped: t.Boolean() }),
  },
  output: {
    list: t.Object({
      /** The library is empty: the words are a choice to start with. */
      isStart: t.Boolean(),
      words: t.Array(suggestion),
    }),
    character: t.Object({
      /** In the library or marked as known, the best known first. */
      own: t.Array(PhraseDto.output.get),
      /** How many there are, as `own` has only the first. */
      ownTotal: t.Integer(),
      /** Frequent words the user does not have yet. */
      others: t.Array(PhraseDto.output.get),
    }),
  },
} as const

export namespace SuggestionsDto {
  export type Word = Static<typeof suggestion>
  export type List = Static<typeof SuggestionsDto.output.list>
  export type Character = Static<typeof SuggestionsDto.output.character>
}
