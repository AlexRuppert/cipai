import { MAX_WORDS_AT_ONCE } from '@/lib/reader/reading'
import { t, type Static } from 'elysia'

// something to see, so neither only spaces nor control characters
const visible = (maxLength: number) =>
  t.String({ maxLength, pattern: '[^\\s\\x00-\\x1f]' })

const name = visible(100)
const word = {
  charText: visible(500),
  /** Empty or missing if it is not known which reading is meant. */
  pinyinText: t.Optional(t.String({ maxLength: 3000 })),
}
const words = t.Array(
  t.Object({
    ...word,
    /** The section of this name, which is created if needed. */
    section: t.Optional(name),
  }),
  { maxItems: MAX_WORDS_AT_ONCE },
)

const parentId = t.Nullable(t.Integer())
const list = { id: t.Integer(), name: t.String(), parentId }

const dto = {
  input: {
    post: t.Object({
      name,
      parentId: t.Optional(parentId),
      words: t.Optional(words),
    }),
    put: t.Object({
      name: t.Optional(name),
      parentId: t.Optional(parentId),
    }),
    addWords: t.Object({ words }),
    removeWords: t.Object({
      wordIds: t.Array(t.Integer(), { minItems: 1 }),
    }),
    move: t.Object({
      wordIds: t.Array(t.Integer(), { minItems: 1 }),
      /** A list or section. */
      to: t.Integer(),
    }),
    /** Says which entry a word means. */
    reading: t.Object({
      wordId: t.Integer(),
      charText: word.charText,
      pinyinText: visible(3000),
    }),
    ofQuery: t.Object({ charText: t.String(), pinyinText: t.String() }),
  },
  output: {
    list: t.Object({
      ...list,
      position: t.Integer(),
      /** Without those of the sections, as for `inLibrary`. */
      words: t.Integer(),
      /** How many of them are in the library. */
      inLibrary: t.Integer(),
    }),
    words: t.Array(
      t.Object({
        id: t.Integer(),
        listId: t.Integer(),
        charText: t.String(),
        pinyinText: t.String(),
      }),
    ),
    memberships: t.Array(
      t.Object({ listId: t.Integer(), wordId: t.Integer() }),
    ),
    /** How a card names a list it belongs to. */
    named: t.Object({ ...list, parentName: t.Nullable(t.String()) }),
  },
} as const
const lists = t.Array(dto.output.list)

export const WordListDto = dto
export const WordListsDto = lists
export namespace WordListDto {
  export namespace Input {
    export type Post = Static<typeof dto.input.post>
    export type Put = Static<typeof dto.input.put>
    export type Word = Static<typeof dto.input.addWords>['words'][number]
    export type Move = Static<typeof dto.input.move>
    export type Reading = Static<typeof dto.input.reading>
  }
  export namespace Output {
    export type List = Static<typeof dto.output.list>
    export type Word = Static<typeof dto.output.words>[number]
    export type Membership = Static<typeof dto.output.memberships>[number]
    export type Named = Static<typeof dto.output.named>
  }
}
