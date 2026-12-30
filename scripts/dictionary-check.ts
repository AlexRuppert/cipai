// Checks the generated words and characters in dist/seeds the way a learner meets them:
//   bun run dictionary:check             everything, in about 30 seconds
//   bun run dictionary:check reader ...  only some of: entries, parts, reader, search
//   bun run dictionary:check misses      search, and each translation that finds another word first
// Run it after a change to the source, the seeds, the reader or the search, after
// `bun run seed:generate`. Needs no database: the search uses one in memory.
import '../src/test/preload'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import levels from '@/assets/data/hsk/levels.json'
import { isInFonts } from '@/lib/characters/parts'
import { translationsOf } from '@/lib/dictionary/meaning-text'
import { tokenizePinyin } from '@/lib/dictionary/pinyin'
import { correctOf, readWords, type GrammarPoint } from '@/lib/grammar/grammar'
import {
  findCandidates,
  splitText,
  type FoundWord,
} from '@/lib/reader/split-text'
import { EXTRA_ENTRIES } from '@/seeding/extra-entries'
import {
  loadCharacterComponentSeeds,
  loadCharacterSeeds,
  loadPhraseSeeds,
} from '@/seeding/seed-files'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import { isExpected, searchExamples } from './search-examples'

const POINTS = 'src/assets/data/grammar/points'
const UNRANKED = 1_000_000
const BASIC_LEVELS = 4
/** What must not be left in a text: "CL:個|个[ge4]". */
const LEFTOVER = /\bCL:|\p{Script=Han}\||\[[^\]]*[a-z]{2}[1-5][^\]]*\]/u
/** What is no name for a part. */
const NO_NAME = /radical|variant of|surname|used in|^\(/i

type Phrase = PhraseDto.Input.Post
const official = Object.entries(levels).flatMap(([level, words]) =>
  words.map((word) => {
    const [charText = '', pinyinText = ''] = word.split(' ')
    return { charText, pinyinText, level: Number(level) }
  }),
)
let phrases: Phrase[] = []

/** Prints the problems and says how many of `total` are fine. */
function report(name: string, total: number, problems: string[]) {
  for (const problem of problems) console.log(`${name}: ${problem}`)
  console.log(`${name}: ${total - problems.length} of ${total} are right.`)
}

function checkEntries() {
  report(
    'entries',
    phrases.length,
    phrases.flatMap(({ charText, pinyinText, definitions }) => {
      const wrong = definitions.find((text) => LEFTOVER.test(text))
      if (definitions.length && !wrong) return []
      return `${charText} ${pinyinText}: ${wrong ?? 'no meaning'}`
    }),
  )
  const readings = Map.groupBy(phrases, ({ charText }) => charText)
  const seen = new Set<string>()
  report(
    'levels',
    official.length,
    official.flatMap(({ charText, pinyinText, level }) => {
      const all = (readings.get(charText) ?? []).toSorted(
        (a, b) => (a.rank ?? UNRANKED) - (b.rank ?? UNRANKED),
      )
      const own = all.find((phrase) => phrase.pinyinText === pinyinText)
      const isUsual = !seen.has(charText)
      seen.add(charText)
      if (own?.hsk !== level)
        return `${charText} ${pinyinText} has ${own?.hsk}, not ${level}`
      return isUsual && own !== all[0]
        ? `${charText} is usually ${pinyinText}, not ${all[0]!.pinyinText}`
        : []
    }),
  )
}

async function checkParts() {
  const rows = new Map(
    (await loadCharacterComponentSeeds()).map((row) => [row.char, row]),
  )
  const characters = new Set(official.flatMap(({ charText }) => [...charText]))
  const known = new Set((await loadCharacterSeeds()).map(({ char }) => char))
  const parts = [
    ...new Set(
      [...characters].flatMap(
        (char) => rows.get(char)?.allDecompositionItems ?? [],
      ),
    ),
  ]
  report('characters', characters.size, [...characters.difference(known)])
  report(
    'parts',
    parts.length,
    parts.flatMap((part) => {
      const name = rows.get(part)?.definition ?? ''
      if (!isInFonts(part)) return `${part} cannot be shown`
      return !name || NO_NAME.test(name) ? `${part} is called "${name}"` : []
    }),
  )
}

/** The syllable of each character; none if their number differs, as in 4S店. */
function syllablesOf(words: { text: string; pinyin: string }[]) {
  return words.flatMap(({ text, pinyin }) => {
    const chars = [...text]
    const syllables = tokenizePinyin(pinyin)
    return chars.map((char, index) => ({
      char,
      pinyin: chars.length === syllables.length ? syllables[index]! : '',
    }))
  })
}

const isNeutral = (a: string, b: string) =>
  a.slice(0, -1) === b.slice(0, -1) && (a.endsWith('5') || b.endsWith('5'))

/** Reads the sentences of the grammar, whose pinyin is written by hand. */
async function checkReader() {
  const words: FoundWord[] = phrases.map((phrase, id) => ({
    ...phrase,
    id,
    rank: phrase.rank ?? UNRANKED,
  }))
  const found = Map.groupBy(words, ({ charText }) => charText)
  const points: GrammarPoint[] = await Promise.all(
    readdirSync(POINTS).map((file) => Bun.file(join(POINTS, file)).json()),
  )
  const sentences = new Map(
    points.flatMap((point) =>
      correctOf(point).map((zh) => [zh, point.marked[zh] ?? ''] as const),
    ),
  )
  let total = 0
  const wrong: string[] = []
  for (const [zh, marked] of sentences) {
    const right = syllablesOf(readWords(marked))
    const read = syllablesOf(
      splitText(findCandidates(zh), found).map((token) => ({
        text: token.text,
        pinyin:
          token.pinyinText ??
          (token.wordIds ? words[token.wordIds[0]!]!.pinyinText : ''),
      })),
    )
    right.forEach(({ char, pinyin }, index) => {
      const own = read[index]?.pinyin
      if (!pinyin || !own) return
      total++
      if (pinyin !== own && !isNeutral(pinyin, own))
        wrong.push(`${char} is ${pinyin}, not ${own}: ${zh}`)
    })
  }
  report('reader', total, wrong.toSorted())
}

/** The words of the first levels, by the translation that a card shows first. */
function wordsByTranslation() {
  const definitions = new Map(
    phrases.map((phrase) => [
      `${phrase.charText} ${phrase.pinyinText}`,
      phrase.definitions,
    ]),
  )
  const words = official
    .filter(({ level }) => level <= BASIC_LEVELS)
    .map(({ charText, pinyinText }) => `${charText} ${pinyinText}`)
    .map((word) => ({
      word,
      query: translationsOf(definitions.get(word)?.[0] ?? '')[0]!
        .replaceAll(/\([^)]*\)/g, '')
        .trim(),
    }))
    .filter(({ query }) => /^[a-z' -]{3,}$/i.test(query))
  return Map.groupBy(words, ({ query }) => query)
}

async function checkSearch(showMisses = false) {
  const { runMigrations } = await import('@/server/db/migration')
  const { initializePhraseDefinitionsFts } = await import('@/server/db/fts')
  const { PhrasesService } =
    await import('@/server/api/dictionary/phrases/phrases.service')
  await runMigrations()
  initializePhraseDefinitionsFts()
  await PhrasesService.addPhrases(phrases)
  const missed: string[] = []
  for (const example of searchExamples) {
    const results = await PhrasesService.searchPhrases(example.query, '')
    if (isExpected(example, results[0])) continue
    const first = results
      .slice(0, 5)
      .map(({ charText, pinyinText }) => `${charText} ${pinyinText}`)
    missed.push(`${example.query} finds ${first.join(', ')}`)
  }
  report('search', searchExamples.length, missed)

  // Not all can come first, but the number shows what a change does beyond the examples.
  const translations = wordsByTranslation()
  let found = 0
  for (const [query, words] of translations) {
    const [first] = await PhrasesService.searchPhrases(query, '')
    const name = `${first?.charText} ${first?.pinyinText}`
    if (words.some(({ word }) => word === name)) found++
    else if (showMisses)
      console.log(
        `  ${query} finds ${name}, not ${words.map(({ word }) => word).join(', ')}`,
      )
  }
  console.log(
    `search: ${found} of ${translations.size} translations find their word of HSK 1 to ${BASIC_LEVELS} first.`,
  )
}

const checks: Record<string, () => void | Promise<void>> = {
  entries: checkEntries,
  parts: checkParts,
  reader: checkReader,
  search: () => checkSearch(),
  misses: () => checkSearch(true),
}
const chosen = process.argv.slice(2)
const unknown = chosen.filter((name) => !checks[name])
if (unknown.length) {
  console.error(`No such check: ${unknown}. Use: ${Object.keys(checks)}`)
  process.exit(1)
}
phrases = [...(await loadPhraseSeeds()), ...EXTRA_ENTRIES]
for (const [name, check] of Object.entries(checks))
  if (chosen.length ? chosen.includes(name) : name !== 'misses') await check()
