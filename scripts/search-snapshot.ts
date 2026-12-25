// Shows whether a change alters dictionary results or their speed:
//   bun run search:snapshot save      before the change
//   bun run search:snapshot compare   after it
// Works on a temporary copy of the configured database.
// Also lists the examples whose expected word does not come first.
import config from '../drizzle.config'
import { Database } from 'bun:sqlite'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { unique } from 'radashi'
import { isExpected, searchExamples } from './search-examples'

type Result = object & { charText?: string; pinyinText?: string }
type Snapshot = Record<string, { ms: number; results: Result[] }>

const PHRASES =
  'to|hello|water|variant|你好|的|学习|nihao|ni3hao3|nǐ hǎo|shi|shi4|a b|"x|%'
const CHARACTERS = '你,好|hao3|hao|ni3,水,shi|好-hao3|hello'
const RUNS = 3

const [mode] = process.argv.slice(2)
const file = join(tmpdir(), 'cipai-search-snapshot.json')
const source = config.dbCredentials.url
if (mode !== 'save' && mode !== 'compare') {
  console.error('Use: bun run search:snapshot save|compare')
  process.exit(1)
}
if (!existsSync(source)) {
  console.error(`No database at ${source}. Run: bun run db:init`)
  process.exit(1)
}
if (mode === 'compare' && !existsSync(file)) {
  console.error('Nothing to compare with. Run "save" on the old code first.')
  process.exit(1)
}

const directory = mkdtempSync(join(tmpdir(), 'cipai-search-'))
const copy = join(directory, 'db.sqlite')
const original = new Database(source, { readonly: true })
original.run('VACUUM INTO ?', [copy])
original.close()

// The connection reads this object, so it must change before the services load.
config.dbCredentials.url = copy
const { closeDb } = await import('@/server/db/connection')
const { PhrasesService } =
  await import('@/server/api/dictionary/phrases/phrases.service')
const { CharactersService } =
  await import('@/server/api/dictionary/characters/characters.service')

const { runMigrations } = await import('@/server/db/migration')
const { initializePhraseDefinitionsFts } = await import('@/server/db/fts')
// The local database may be older than the code.
await runMigrations()
initializePhraseDefinitionsFts()

const snapshot: Snapshot = {}
async function record(name: string, query: () => Promise<Result[]>) {
  const times: number[] = []
  let results: Result[] = []
  for (let run = 0; run < RUNS; run++) {
    const start = performance.now()
    results = await query()
    times.push(performance.now() - start)
  }
  snapshot[name] = { ms: Math.round(Math.min(...times)), results }
}

try {
  for (const query of unique([
    ...PHRASES.split('|'),
    ...searchExamples.map(({ query }) => query),
  ])) {
    await record(`phrases ${query}`, () =>
      PhrasesService.searchPhrases(query, 'no-user'),
    )
  }
  for (const query of CHARACTERS.split('|')) {
    await record(`characters ${query}`, () =>
      CharactersService.getCharacters(query.split(',')),
    )
  }
} finally {
  closeDb()
  rmSync(directory, { recursive: true, force: true, maxRetries: 10 })
}

const firstThree = (results: Result[] = []) =>
  results
    .slice(0, 3)
    .map(({ charText, pinyinText }) => `${charText} ${pinyinText}`)
    .join(', ')
const phrasesFor = (query: string) =>
  snapshot[`phrases ${query}`].results as {
    charText: string
    pinyinText: string
  }[]
const missed = searchExamples.filter(
  (example) => !isExpected(example, phrasesFor(example.query)[0]),
)
for (const { query } of missed) {
  console.log(`not first: ${query}: ${firstThree(phrasesFor(query))}`)
}
console.log(
  `${searchExamples.length - missed.length} of ${searchExamples.length} examples have the expected word first.`,
)

if (mode === 'save') {
  await Bun.write(file, JSON.stringify(snapshot))
  console.log(`Saved ${Object.keys(snapshot).length} queries to ${file}`)
} else {
  const before: Snapshot = await Bun.file(file).json()
  let changed = 0
  // a field that is new everywhere says nothing about what is found
  const fieldsBefore = new Set<string>()
  const newFields = new Set<string>()
  JSON.stringify(before, (field, value: unknown) => {
    fieldsBefore.add(field)
    return value
  })
  const withoutNew = (results: Result[]) =>
    JSON.stringify(results, (field, value: unknown) => {
      if (fieldsBefore.has(field)) return value
      newFields.add(field)
      return undefined
    })
  for (const [name, { ms, results }] of Object.entries(snapshot)) {
    const old = before[name]
    const same = JSON.stringify(old?.results) === withoutNew(results)
    if (!same) changed++
    console.log(
      `${same ? 'same   ' : 'CHANGED'} ${name}: ${old?.results.length} -> ${results.length} results, ${old?.ms} -> ${ms} ms`,
    )
    if (!same && firstThree(old?.results) !== firstThree(results)) {
      console.log(
        `          ${firstThree(old?.results)}  ->  ${firstThree(results)}`,
      )
    }
  }
  if (newFields.size)
    console.log(`New fields, not compared: ${[...newFields].join(', ')}`)
  console.log(`${changed} of ${Object.keys(snapshot).length} queries changed.`)
  if (changed > 0) process.exitCode = 1
}
