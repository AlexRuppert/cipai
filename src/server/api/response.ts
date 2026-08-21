import type { Static } from 'elysia'
import type { TSchema } from '@sinclair/typebox'
import { Value } from '@sinclair/typebox/value'

export function stripToSchema<T extends TSchema>(
  schema: T,
  input: unknown,
): Static<T> {
  const result = Value.Clean(schema, Value.Clone(input))

  if (!Value.Check(schema, result)) {
    throw new TypeError('Result has missing or invalid response fields')
  }

  return result as Static<T>
}
