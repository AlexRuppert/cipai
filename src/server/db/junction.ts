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
