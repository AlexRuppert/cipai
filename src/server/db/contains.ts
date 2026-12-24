import { sql, type SQL, type SQLWrapper } from 'drizzle-orm'

/** Longer texts are in no column, and SQLite refuses to search for them. */
const MAX_LENGTH = 1000

/** Whether the column contains the text, whose `%` and `_` are not placeholders. */
export function contains(column: SQLWrapper, text: string): SQL {
  if (text.length > MAX_LENGTH) return sql`0`
  const literal = text.replaceAll(/[\\%_]/g, String.raw`\$&`)
  return sql`${column} LIKE ${`%${literal}%`} ESCAPE '\\'`
}
