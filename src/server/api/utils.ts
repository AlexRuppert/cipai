import type { User } from 'better-auth'
import { t, type Static } from 'elysia'
import { cluster, omit, parallel } from 'radashi'
import { push } from 'svelte-spa-router'

export function optionalizeKeys<T extends Record<string, any>>(schema: T) {
  const optionalizedSchema: Record<string, any> = {}
  for (const key in schema) {
    optionalizedSchema[key] = t.Optional(schema[key])
  }
  return optionalizedSchema as T
}

export const idColumn = t.Object({
  id: t.Number(),
})
const DEFAULT_PAGE = 1
const DEFAULT_LIMIT = 1000
const MAX_LIMIT = 1000
export const paginationQuery = t.Object({
  page: t.Optional(t.Numeric({ minimum: 1, default: DEFAULT_PAGE })),
  limit: t.Optional(
    t.Numeric({ minimum: 1, maximum: MAX_LIMIT, default: DEFAULT_LIMIT }),
  ),
})

export const getPaginationQueryValues = (
  query: Static<typeof paginationQuery>,
) => ({
  limit: query?.limit ?? DEFAULT_LIMIT,
  offset: ((query?.page ?? DEFAULT_PAGE) - 1) * (query?.limit ?? DEFAULT_LIMIT),
})

export async function doInChunks<T, R>(
  items: T[],
  chunkSize: number,
  parallelism: number,
  fn: (chunk: T[]) => Promise<R>,
): Promise<R[]> {
  const chunkedItemList = cluster(items, chunkSize)

  const chunkedResult = await parallel(
    parallelism,
    chunkedItemList,
    async (chunk) => await fn(chunk),
  )
  return chunkedResult
}

export function omitIds<T extends Record<string, any>>(obj: T) {
  return omit(obj, ['id'])
}

export const deriveUserHelper = (all: any & { user: User }) => {
  return {
    user: all.user as User,
  }
}
