import { ConsoleLogWriter, DefaultLogger } from 'drizzle-orm'

/** SQL logging is off by default; set DB_LOG=1 to print every query. */
export const logger =
  process.env.DB_LOG === '1'
    ? new DefaultLogger({ writer: new ConsoleLogWriter() })
    : false
