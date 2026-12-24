import { sql } from 'drizzle-orm'

/** One parameter for any number of values, as in `column IN ${listed(ids)}`. */
export const listed = (values: (string | number)[]) =>
  sql`(SELECT value FROM json_each(${JSON.stringify(values)}))`
