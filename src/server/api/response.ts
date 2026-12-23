import type { Static } from 'elysia'
import type { TSchema } from '@sinclair/typebox'
import { TypeCompiler, type TypeCheck } from '@sinclair/typebox/compiler'
import { Value } from '@sinclair/typebox/value'

const compiled = new WeakMap<TSchema, TypeCheck<TSchema>>()

/**
 * Removes what the schema does not name. Build response schemas with
 * `t.Composite`, not `t.Intersect`: cleaning those takes many times longer. Pass a
 * constant: each new schema object is compiled again.
 */
export function stripToSchema<T extends TSchema>(
  schema: T,
  input: unknown,
): Static<T> {
  const result = Value.Clean(schema, Value.Clone(input))

  let checker = compiled.get(schema)
  if (!checker) compiled.set(schema, (checker = TypeCompiler.Compile(schema)))

  if (!checker.Check(result)) {
    throw new TypeError('Result has missing or invalid response fields')
  }

  return result as Static<T>
}
