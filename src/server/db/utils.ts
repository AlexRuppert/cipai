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
