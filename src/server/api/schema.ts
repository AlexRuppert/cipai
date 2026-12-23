import { t } from 'elysia'

export const idColumn = t.Object({
  id: t.Number(),
})

/**
 * One of the given texts. `t.UnionEnum` alone fills in the first one when a request
 * omits the value, so a missing choice would be saved as if the user had made it.
 */
export const oneOf = <
  const T extends [string, ...string[]] | readonly [string, ...string[]],
>(
  values: T,
) =>
  // oxlint-disable-next-line no-restricted-properties
  t.UnionEnum(values, { default: undefined })
