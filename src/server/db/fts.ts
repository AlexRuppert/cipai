import { rawDb } from './connection'

const FTS_MIGRATION_NAME = 'phrases_definitions_fts_v1'

export function initializePhraseDefinitionsFts() {
  rawDb.run(`
    CREATE TABLE IF NOT EXISTS app_fts_migrations (
      name TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `)
  rawDb.run(`
    CREATE VIRTUAL TABLE IF NOT EXISTS phrases_definitions_fts USING fts5(
      definitions,
      content = 'phrases',
      content_rowid = 'id',
      tokenize = 'unicode61'
    )
  `)
  // The words of the index, to correct what was typed. It stores nothing itself.
  rawDb.run(`
    CREATE VIRTUAL TABLE IF NOT EXISTS phrases_definitions_words
    USING fts5vocab(phrases_definitions_fts, row)
  `)
  rawDb.run(`
    CREATE TRIGGER IF NOT EXISTS phrases_definitions_fts_ai
    AFTER INSERT ON phrases BEGIN
      INSERT INTO phrases_definitions_fts (rowid, definitions)
      VALUES (new.id, new.definitions);
    END
  `)
  rawDb.run(`
    CREATE TRIGGER IF NOT EXISTS phrases_definitions_fts_ad
    AFTER DELETE ON phrases BEGIN
      INSERT INTO phrases_definitions_fts (phrases_definitions_fts, rowid, definitions)
      VALUES ('delete', old.id, old.definitions);
    END
  `)
  rawDb.run(`
    CREATE TRIGGER IF NOT EXISTS phrases_definitions_fts_au
    AFTER UPDATE OF definitions ON phrases BEGIN
      INSERT INTO phrases_definitions_fts (phrases_definitions_fts, rowid, definitions)
      VALUES ('delete', old.id, old.definitions);
      INSERT INTO phrases_definitions_fts (rowid, definitions)
      VALUES (new.id, new.definitions);
    END
  `)

  const applied = rawDb
    .query('SELECT name FROM app_fts_migrations WHERE name = $name')
    .get({ $name: FTS_MIGRATION_NAME }) as { name: string } | null

  if (applied) return

  const migrate = rawDb.transaction(() => {
    rawDb.run(
      "INSERT INTO phrases_definitions_fts (phrases_definitions_fts) VALUES ('rebuild')",
    )
    rawDb
      .query('INSERT INTO app_fts_migrations (name) VALUES ($name)')
      .run({ $name: FTS_MIGRATION_NAME })
  })
  migrate()
}
