import { error } from 'console'
import { SQL, sql } from 'drizzle-orm'
import type { InferInsertModel, Table } from 'drizzle-orm/table'
import type { BuildRefine } from 'drizzle-typebox'

export type DbErrorCode = 'CONSTRAINT' | 'OTHER'
export function getDbErrorCode(error: any): DbErrorCode {
  if (error?.cause?.code?.includes('SQLITE_CONSTRAINT')) {
    return 'CONSTRAINT'
  }
  return 'OTHER'
}

export const omitColumns = { id: false } as const

export function unauthorized(cause?: any) {
  return error(401, {
    errors: { body: [cause ? `${cause}` : 'Invalid credentials'] },
  })
}

export function createSharedRefinements<
  T extends Table,
  ValidKeys extends keyof InferInsertModel<T>,
  R extends BuildRefine<Pick<T['_']['columns'], ValidKeys>>,
>(
  table: T,
  refinements: { [K in keyof R]: K extends ValidKeys ? R[K] : never },
): R {
  return refinements
}

export function updateColumnsOnConflict<T>(columns: (keyof T)[]): {
  set: Record<string, unknown>
} {
  const set = Object.fromEntries(
    columns.map((key) => [key, sql.raw(`excluded.${key as string}`)]),
  )
  const setWhere: SQL[] = columns.map(
    (key) => sql`${key as string} IS DISTINCT FROM excluded.${key as string}`,
  )
  return { set }
}

type JunctionRow<T> = T extends readonly (infer TRow)[] ? TRow : never

type FlattenedJunction<
  TJunction,
  TChildField extends keyof TJunction,
  TOmittedJunctionKeys extends readonly PropertyKey[],
> =
  NonNullable<TJunction[TChildField]> extends infer TChild
    ? TChild extends { id: unknown }
      ? Omit<TChild, 'id'> & { id: TChild['id'] } & Omit<
            TJunction,
            TChildField | 'id' | TOmittedJunctionKeys[number]
          >
      : never
    : never

export function unfoldJunction<
  TParent extends Record<string, unknown>,
  TRelationKey extends keyof TParent & string,
  TFlattenedKey extends string,
  TJunction extends Record<string, unknown> = Extract<
    JunctionRow<TParent[TRelationKey]>,
    Record<string, unknown>
  >,
  TChildField extends keyof TJunction & string = keyof TJunction & string,
  TOmittedJunctionKeys extends readonly (keyof TJunction & string)[] = [],
>(
  parent: TParent,
  relationKey: TRelationKey,
  childField: TChildField,
  flattenedKey: TFlattenedKey,
  junctionKeysToOmit?: TOmittedJunctionKeys,
  childFieldMappingFn?: (
    child: NonNullable<TJunction[TChildField]>,
  ) => Record<string, unknown>,
): Omit<TParent, TRelationKey> & {
  [K in TFlattenedKey]: Array<
    FlattenedJunction<TJunction, TChildField, TOmittedJunctionKeys>
  >
} {
  const rows = parent[relationKey] as readonly TJunction[]
  const { [relationKey]: _relation, ...parentWithoutRelation } = parent
  const omittedJunctionKeys = new Set<string>(junctionKeysToOmit ?? [])

  return {
    ...parentWithoutRelation,
    [flattenedKey]: rows.flatMap((row) => {
      const { [childField]: child, ...junction } = row

      if (child == null || typeof child !== 'object') return []

      return [
        {
          ...Object.fromEntries(
            Object.entries(junction).filter(
              ([key]) => !omittedJunctionKeys.has(key),
            ),
          ),
          ...(childFieldMappingFn?.(child) ?? child),
        },
      ]
    }),
  } as Omit<TParent, TRelationKey> & {
    [K in TFlattenedKey]: Array<
      FlattenedJunction<TJunction, TChildField, TOmittedJunctionKeys>
    >
  }
}

export function isDefined<T>(value: T | undefined): value is T {
  return value !== undefined
}
