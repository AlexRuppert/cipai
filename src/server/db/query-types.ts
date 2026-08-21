export type DbQueryResult<T extends (...args: never[]) => unknown> =
  NonNullable<Awaited<ReturnType<T>>>

export type DbQueryResultRelations<
  BaseType,
  T extends (...args: never[]) => unknown,
> = AdditionsOptional<BaseType, NonNullable<Awaited<ReturnType<T>>>>

type WithPresentKeys<O extends object, K extends keyof O> = O & {
  [P in K]-?: NonNullable<O[P]>
}

export function presentKeysFor<O extends object>() {
  return <const K extends readonly (keyof O)[]>(...keys: K) =>
    (value: O): value is WithPresentKeys<O, K[number]> =>
      keys.every(
        (key) =>
          Object.hasOwn(value, key) &&
          (value as Record<PropertyKey, unknown>)[key] != null,
      )
}

export type AdditionsOptional<BaseType, ExtendedType> = BaseType &
  Partial<Pick<ExtendedType, Exclude<keyof ExtendedType, keyof BaseType>>>

export type FindManyWhere<
  T extends { findMany: (...args: never[]) => unknown },
> = NonNullable<Parameters<T['findMany']>[0]>['where']

export type Debug<T> = { [K in keyof T]: T[K] }
