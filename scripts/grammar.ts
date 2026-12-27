// Checks the points of grammar and adds pinyin, all without AI; see docs/grammar-catalogue.md.
//   bun run grammar fill <ids>   adds pinyin from the dictionary; see scripts/grammar-fill.ts
//   bun run grammar show [ids]   prints the texts without pinyin, for reviewing them
//   bun run grammar check        words, pinyin and limits
//   bun run grammar missing      the points without a text, by level
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { allEntries } from 'chinese-lexicon'
import chapters from '@/assets/data/grammar/catalogue.json'
import gaps from '@/assets/data/grammar/gaps.json'
import {
  allChinese,
  correctOf,
  hasHanzi,
  partsOf,
  practicedIn,
  readWords,
  textsOf,
  type CatalogueEntry,
  type GrammarPoint,
} from '@/lib/grammar/grammar'
import type { Gaps } from '@/lib/grammar/practice'
import { fill } from './grammar-fill'

const POINTS = 'src/assets/data/grammar/points'
/** Words that are rarer than this in film subtitles are reported. */
const COMMON_RANK = 4000
/** Examples and sentences for practice together. */
const MAX_SENTENCES = 12

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

const catalogue: CatalogueEntry[] = chapters.flatMap(({ points }) => points)

async function readPoints(): Promise<GrammarPoint[]> {
  const points: GrammarPoint[] = await Promise.all(
    readdirSync(POINTS).map((file) => Bun.file(join(POINTS, file)).json()),
  )
  const position = (id: string) => catalogue.findIndex((e) => e.id === id)
  return points.sort((a, b) => position(a.id) - position(b.id))
}

const save = (point: GrammarPoint) =>
  Bun.write(
    join(POINTS, `${point.id}.json`),
    `${JSON.stringify(point, null, 2)}\n`,
  )

async function choose(ids: string[]) {
  const points = await readPoints()
  return ids.length ? points.filter(({ id }) => ids.includes(id)) : points
}

const gapsOf = (id: string) => (gaps as Gaps)[id] ?? []

const plain = (pinyin: string) => pinyin.toLowerCase().replace(/[^a-z0-9]/g, '')

function check(points: GrammarPoint[]) {
  const entries = new Map<string, (typeof allEntries)[number][]>()
  for (const entry of allEntries)
    entries.set(entry.simp, [...(entries.get(entry.simp) ?? []), entry])
  const readings = (word: string) =>
    (entries.get(word) ?? []).map((e) =>
      plain(e.pinyinTones.replace(/u:|ü/g, 'v')),
    )
  const countWords = (text: string) => text.split(/\s+/).length

  for (const point of points) {
    const { id, summary, explanation, words, examples, mistakes } = point
    const compare = point.compare ?? []
    const { pattern } = catalogue.find((e) => e.id === id)!
    const said = new Set<string>()
    const say = (text: string) => {
      if (!said.has(text)) console.log(`${id}: ${text}`)
      said.add(text)
    }
    const limit = (name: string, text: string, max: number) => {
      const count = countWords(text)
      if (count > max) say(`${name} has ${count} words`)
    }
    limit('summary', summary, 20)
    limit('explanation', explanation, 80)
    if (examples.length !== 4) say(`${examples.length} examples`)
    const sentences = practicedIn(point).map(({ zh }) => zh)
    if (sentences.length > MAX_SENTENCES) say(`${sentences.length} sentences`)
    if (new Set(sentences).size < sentences.length) say('has a sentence twice')
    for (const { zh } of gapsOf(id))
      if (!sentences.includes(zh)) say(`gap without a sentence: ${zh}`)
    if (mistakes.length > 3) say(`${mistakes.length} mistakes`)
    if (compare.length > 3 || words.length > 12)
      say('too many comparisons or words')

    for (const text of textsOf(point))
      for (const { id: other } of catalogue)
        if (other.includes('-') && text.includes(other))
          say(`shows the id ${other}`)
    for (const other of compare)
      if (!catalogue.some((e) => e.id === other.id))
        say(`compares with unknown ${other.id}`)

    const marked = point.marked
    const allowed = partsOf(pattern)
    for (const zh of correctOf(point))
      if (marked[zh] && !readWords(marked[zh]).some(({ part }) => part))
        say(`no parts: ${zh}`)
    for (const zh of sentences) if ([...zh].length > 17) say(`long: ${zh}`)
    for (const zh of allChinese(point)) {
      if (!marked[zh]) {
        say(`not marked: ${zh}`)
        continue
      }
      for (const { text, pinyin, part } of readWords(marked[zh])) {
        if (part && part !== text && !allowed.includes(part))
          say(`unknown part ${part} in ${marked[zh]}`)
        if (!pinyin) {
          if (hasHanzi(text)) say(`no pinyin: ${text} in ${zh}`)
          continue
        }
        const known = readings(text)
        if (!known.length) say(`not in the dictionary: ${text} in ${zh}`)
        else if (!known.includes(pinyin))
          say(`pinyin ${text} ${pinyin}, dictionary ${known} in ${zh}`)
        const rank = Math.min(
          ...(entries.get(text) ?? []).map(
            (e) => e.statistics?.movieWordRank ?? Infinity,
          ),
        )
        if (known.length && rank > COMMON_RANK) say(`rare: ${text} (${rank})`)
      }
    }
  }
}

/** Short and without pinyin, so that many texts can be read at once. */
const outline = (point: GrammarPoint) =>
  [
    `## ${point.id}`,
    point.summary,
    point.explanation,
    `Words: ${point.words.join(' ')}`,
    ...point.examples.map(({ zh, en }) => `- ${zh} ${en}`),
    ...(point.practice ?? []).map(({ zh, en }) => `+ ${zh} ${en}`),
    ...gapsOf(point.id).map(
      ({ zh, word, wrong }) =>
        `_ ${zh} ${word}, not ${wrong.map((w) => w.split('|')[0]).join(' ')}`,
    ),
    ...point.mistakes.map(
      ({ wrong, right, en, why }) => `✗ ${wrong} ✓ ${right} ${en} – ${why}`,
    ),
    ...(point.compare ?? []).map(
      ({ id, difference }) => `~ ${id}: ${difference}`,
    ),
    ...(point.doubts ? [`? ${point.doubts}`] : []),
  ].join('\n')

async function fillAll(ids: string[]) {
  for (const point of await choose(ids)) {
    const { point: filled, problems } = fill(point)
    await save(filled)
    for (const problem of problems) console.log(`${point.id}: ${problem}`)
  }
}

async function missing() {
  const written = new Set((await readPoints()).map(({ id }) => id))
  for (const level of [1, 2, 3, 4]) {
    const open = catalogue.filter(
      (e) => e.level === level && !written.has(e.id),
    )
    console.log(
      `HSK ${level}, ${open.length}: ${open.map(({ id }) => id).join(' ')}`,
    )
  }
}

const [action, ...ids] = process.argv.slice(2)
if (action === 'fill') await fillAll(ids)
else if (action === 'show')
  console.log((await choose(ids)).map(outline).join('\n\n'))
else if (action === 'check') check(await readPoints())
else if (action === 'missing') await missing()
else fail('Use: fill [ids], show [ids], check or missing')
