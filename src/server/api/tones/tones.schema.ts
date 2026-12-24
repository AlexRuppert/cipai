import { t, type Static } from 'elysia'

const word = t.Object({
  id: t.Integer(),
  charText: t.String(),
  pinyinText: t.String(),
  definitions: t.Array(t.String()),
  /** In the library of the user. */
  isOwn: t.Boolean(),
})

export const TonesDto = {
  output: { words: t.Array(word) },
} as const

export namespace TonesDto {
  export type Word = Static<typeof word>
}
