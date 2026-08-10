import {
  customType,
  integer,
  primaryKey,
  snakeCase,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'

export * from './auth-schema'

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
export const characters = snakeCase.table(
  'characters',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    key: text().notNull(),
    char: text().notNull(),
    trad: text().notNull(),
    pinyin: text().notNull(),
    hsk: integer().notNull(),
    rank: integer().notNull(),
    definitions: text({ mode: 'json' }).$type<string[]>().notNull(),
  },
  (table) => [uniqueIndex('characters_key_idx').on(table.key)],
)

export const CharacterComponentTypeEnum = [
  'meaning',
  'sound',
  'iconic',
  'simplified',
  'deleted',
  'unknown',
] as const

export type CharacterComponentType = (typeof CharacterComponentTypeEnum)[number]
export const characterToCharacterComponents = snakeCase.table(
  'character_to_character_components',
  {
    characterId: integer()
      .notNull()
      .references(() => characters.id),
    componentId: integer()
      .notNull()
      .references(() => characterComponents.id),
    type: text().$type<CharacterComponentType>().notNull(), // 'meaning' | 'sound' | 'iconic' | 'simplified' | 'deleted' | 'unknown'
  },
  (table) => [
    primaryKey({
      name: 'custom_name',
      columns: [table.characterId, table.componentId],
    }),
  ],
)

export const characterComponents = snakeCase.table(
  'character_components',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    key: text().notNull(),
    char: text().notNull(),
    pinyin: text().notNull(),
    notes: text().notNull(),
    definition: text().notNull(),
  },
  (table) => [uniqueIndex('character_components_key_idx').on(table.key)],
)
