import { cluster, parallel, unique } from 'radashi'

export async function doInChunks<T, R>(
  items: T[],
  chunkSize: number,
  parallelism: number,
  fn: (chunk: T[]) => Promise<R>,
): Promise<R[]> {
  const chunkedItemList = cluster(items, chunkSize)

  return parallel(
    parallelism,
    chunkedItemList,
    async (chunk) => await fn(chunk),
  )
}

export function normalizeQueryStringArray(
  query: string | string[] | undefined,
): string[] {
  if (!query) return []

  const values = Array.isArray(query) ? query : [query]

  return unique(
    values.map((item) => item.trim()).filter((item) => item.length > 0),
  )
}

export function mapProp<T, K extends keyof T>(array: T[], prop: K): T[K][] {
  return array.map((item) => item[prop])
}
