import { customType, integer, snakeCase, text } from 'drizzle-orm/sqlite-core'

const timestamp = customType<{
  data: Date
  driverData: string
}>({
  dataType() {
    return 'datetime'
  },
  fromDriver(value: string): Date {
    return new Date(value)
  },
})

export const tags = snakeCase.table('tags', {
  id: integer().primaryKey({ autoIncrement: true }),
  name: text().notNull().unique(),
  color: text().notNull().default('#000000'),
})
