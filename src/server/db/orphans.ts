import { rawDb } from './connection'

export interface OrphanSummary {
  table: string
  missingParent: string
  rows: number
}

/** Counts rows that violate a foreign key. Works while enforcement is off. */
export function findOrphans(): OrphanSummary[] {
  return rawDb
    .query<OrphanSummary, []>(
      `SELECT "table", parent AS missingParent, count(*) AS rows
       FROM pragma_foreign_key_check GROUP BY "table", parent`,
    )
    .all()
}
