import { getColumns, sql } from 'drizzle-orm'
import { toSnakeCase } from 'drizzle-orm/casing'
import type { SQLiteTable } from 'drizzle-orm/sqlite-core'

export const conflictUpdateAllColumns = (
  table: SQLiteTable,
  except: string[] = ['id'],
) =>
  Object.fromEntries(
    Object.entries(getColumns(table))
      .filter(([colName]) => !except.includes(colName))
      .map(([colName, { name }]) => [
        colName,
        sql.raw(`EXCLUDED."${toSnakeCase(name)}"`),
      ]),
  )
