import { ROUND_LENGTH } from '@/lib/characters/training'
import { t, type Static } from 'elysia'

const gloss = t.Object({
  char: t.String(),
  pinyin: t.String(),
  definitions: t.Array(t.String()),
})

const reading = t.Object({
  pinyin: t.String(),
  isKnown: t.Boolean(),
  definitions: t.Array(t.String()),
  /** Some of the user's words that have it, the best known first. */
  wordIds: t.Array(t.Integer()),
})

const character = t.Object({
  char: t.String(),
  /** Those in the user's words. */
  readings: t.Array(reading),
  /** Pinyin of those in other frequent words. */
  others: t.Array(t.String()),
})

const ownCharacter = t.Object({
  char: t.String(),
  /** 1 for the most common character; null if it is rare. */
  place: t.Nullable(t.Integer()),
  isKnown: t.Boolean(),
  isReviewed: t.Boolean(),
  readings: t.Array(
    t.Object({
      pinyin: t.String(),
      isKnown: t.Boolean(),
    }),
  ),
  others: t.Array(t.String()),
})

const word = t.Object({
  id: t.Integer(),
  charText: t.String(),
  pinyinText: t.String(),
  definitions: t.Array(t.String()),
  isKnown: t.Boolean(),
  isReviewed: t.Boolean(),
})

const options = t.Array(t.String())
const partCharacters = t.Array(
  t.Object({ char: t.String(), pinyin: t.String(), meaning: t.String() }),
)
const readCharacter = t.Object({ char: t.String(), pinyin: t.String() })

const question = t.Union([
  t.Object({ kind: t.Literal('recall'), character }),
  t.Object({ kind: t.Literal('gap'), character, word, options }),
  t.Object({
    kind: t.Literal('lookalikes'),
    character,
    reading,
    options,
    /** The parts that tell the options apart by their meaning; empty if these do not. */
    clues: t.Array(
      t.Object({ char: t.String(), part: t.String(), meaning: t.String() }),
    ),
  }),
  t.Object({
    kind: t.Literal('sound'),
    character,
    pinyin: t.String(),
    part: readCharacter,
    /** Another character with the part that the user has met, or the part itself. */
    relative: readCharacter,
    /** Pinyin. */
    options,
  }),
])

export const CharactersDto = {
  input: {
    /** The characters to ask about, without anything between them. */
    round: t.Object({
      chars: t.String({ minLength: 1, maxLength: ROUND_LENGTH }),
    }),
  },
  output: {
    overview: t.Object({
      /** Of the user's words, the most common first. */
      characters: t.Array(ownCharacter),
      /** How many of the most common characters are known. */
      common: t.Object({ known: t.Integer(), of: t.Integer() }),
      /** The most common ones that are in no word of the user. */
      next: t.Array(gloss),
    }),
    /** Characters that the training can ask about, to choose from on the device. */
    trainable: t.Array(t.Object({ char: t.String(), isKnown: t.Boolean() })),
    round: t.Object({
      questions: t.Array(question),
      /** Those that the readings refer to. */
      words: t.Array(word),
      /** What the wrong answers mean. */
      glosses: t.Array(gloss),
    }),
    /** For the training of common parts, in the order of these. */
    parts: t.Array(
      t.Object({
        char: t.String(),
        examples: partCharacters,
        wrong: partCharacters,
      }),
    ),
    known: t.Array(
      t.Object({
        char: t.String(),
        readings: t.Array(t.Object({ pinyin: t.String(), word: t.String() })),
      }),
    ),
  },
} as const

export namespace CharactersDto {
  export type Overview = Static<typeof CharactersDto.output.overview>
  export type OwnCharacter = Static<typeof ownCharacter>
  export type Trainable = Static<typeof CharactersDto.output.trainable>
  export type Round = Static<typeof CharactersDto.output.round>
  export type Question = Static<typeof question>
  export type Character = Static<typeof character>
  export type Word = Static<typeof word>
  export type Gloss = Static<typeof gloss>
  export type Parts = Static<typeof CharactersDto.output.parts>
  export type Known = Static<typeof CharactersDto.output.known>
}
