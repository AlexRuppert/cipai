import { Database } from 'bun:sqlite'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { StrokesDto } from './strokes.schema'

const SOURCE = 'node_modules/hanzi-writer-data'
/** Made by `bun run strokes:generate` for production, which has no node_modules. */
export const PACKED_STROKES = 'dist/strokes/strokes.sqlite'

const isHanzi = (text: string) => /^\p{Script=Han}$/u.test(text)

/** Puts the thousands of source files, unchanged, into one small file. */
export function packStrokes(target: string) {
  using database = new Database(target, { create: true })
  // with the usual pages of 4 kB, half of the file would be empty
  database.run('PRAGMA page_size = 32768')
  database.run(
    'CREATE TABLE strokes (char TEXT PRIMARY KEY, json BLOB NOT NULL)',
  )
  const insert = database.prepare('INSERT INTO strokes VALUES (?, ?)')
  const chars = readdirSync(SOURCE)
    .map((name) => name.replace(/\.json$/, ''))
    .filter(isHanzi)
  database.transaction(() => {
    for (const char of chars) {
      const json = readFileSync(join(SOURCE, `${char}.json`))
      insert.run(char, Bun.gzipSync(json, { level: 9 }))
    }
  })()
  insert.finalize()
  return chars.length
}

export function readPacked(database: Database, char: string) {
  const row = database
    .query<{ json: Uint8Array<ArrayBuffer> }, [string]>(
      'SELECT json FROM strokes WHERE char = ?',
    )
    .get(char)
  return row && new TextDecoder().decode(Bun.gunzipSync(row.json))
}

function readSource(char: string) {
  const path = join(SOURCE, `${char}.json`)
  return existsSync(path) ? readFileSync(path, 'utf8') : null
}

let packed: Database | undefined

export abstract class StrokesService {
  static get(char: string): StrokesDto.Strokes | null {
    // also keeps other file names out of the path
    if (!isHanzi(char)) return null
    const json = existsSync(SOURCE)
      ? readSource(char)
      : readPacked(
          (packed ??= new Database(PACKED_STROKES, { readonly: true })),
          char,
        )
    return json ? { char, ...JSON.parse(json) } : null
  }
}
