import { describe, expect, test } from 'bun:test'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import {
  BACKUP_VERSION,
  MAX_PART_BYTES,
  packBackup,
  readBackup,
  toParts,
  type BackupLists,
  type ReadBackup,
} from './backup'
import { packZip } from './zip'

const SAMPLES = join(import.meta.dir, 'samples')
const sample = (name: string) => Bun.file(join(SAMPLES, name)).bytes()

async function read(bytes: Uint8Array<ArrayBuffer>): Promise<ReadBackup> {
  const backup = await readBackup(bytes)
  if (typeof backup === 'string') throw new Error(backup)
  return backup
}
const readJson = (value: unknown) =>
  readBackup(new TextEncoder().encode(JSON.stringify(value)))
const zipOf = async (files: Record<string, string>) => {
  const zip = await packZip(
    Object.entries(files).map(([name, text]) => ({ name, text })),
  )
  return new Uint8Array(await zip.arrayBuffer())
}

describe('backups of every version', () => {
  // the same content in the shape of each version; never change them, only add one
  const names = readdirSync(SAMPLES)

  test('have a sample', () => {
    expect(names).toHaveLength(BACKUP_VERSION)
  })

  test.each(names)('%s has today’s shape', async (name) => {
    const { createdAt, lists, isIncomplete } = await read(await sample(name))
    expect(createdAt).toEqual(new Date('2026-12-20T12:00:00.000Z'))
    expect(isIncomplete).toBe(false)
    expect(lists.words).toMatchObject([
      {
        charText: '犰狳',
        note: 'rolls up',
        isKnown: true,
        directions: [
          {
            direction: 'hanzi_to_meaning',
            isActive: true,
            schedule: { model: 'FSRS-7', reps: 1, stability: 2.3 },
            history: [{ rating: 'good' }],
          },
          ...Array(4).fill({ schedule: { reps: 0 } }),
        ],
      },
      { charText: '树懒', source: 'LLM', isKnown: false },
    ])
    expect(lists.knownWords).toMatchObject([{ charText: '食蚁兽' }])
    expect(lists.skippedWords).toMatchObject([{ charText: '树懒' }])
    expect(lists.tags).toMatchObject([{ name: 'desert trip' }])
    expect(lists.texts).toHaveLength(1)
  })

  test('have the training since version 4', async () => {
    const { training } = await read(await sample('version-4.zip'))
    expect(training).toMatchObject({
      characters: { answers: { 犰: [true, false] } },
      hearTones: { answers: { '1': [true] } },
      speakTones: { soon: ['2-3'] },
    })
  })
})

test('the results of practicing grammar are kept', async () => {
  const grammar = { ba: [{ day: '2026-12-01', isRight: true }] }
  const zip = await packBackup(
    {
      tags: [],
      words: [],
      knownWords: [],
      texts: [],
      skippedWords: [],
      lists: [],
      grammar: [],
      grammarSentences: [],
    },
    { characters: null, hearTones: null, speakTones: null, grammar },
  )
  const { training } = await read(new Uint8Array(await zip.arrayBuffer()))
  expect(training.grammar).toEqual(grammar)
})

describe('other files', () => {
  test('are refused', async () => {
    expect(await readBackup(new Uint8Array())).toBe('unknown')
    expect(await readBackup(new TextEncoder().encode('你好'))).toBe('unknown')
    expect(await readJson([])).toBe('unknown')
    expect(await readJson({ format: 'other', version: 1 })).toBe('unknown')
    expect(await readJson({ format: 'cipai-backup' })).toBe('unknown')
    expect(await readBackup(await zipOf({ 'words.json': '[]' }))).toBe(
      'unknown',
    )
  })

  test('of a newer version need a newer app', async () => {
    const version = BACKUP_VERSION + 1
    expect(await readJson({ format: 'cipai-backup', version })).toBe('newer')
  })
})

test('damaged and missing files do not stop the rest', async () => {
  const backup = await read(
    await zipOf({
      'backup.json': JSON.stringify({
        format: 'cipai-backup',
        version: 4,
        counts: { words: 1, texts: 2 },
        somethingNew: true,
      }),
      'words.json': '[{"charText": "犰狳", "pinyinText": "qiu2yu2"}]',
      'texts.json': '[{"content": "cut o',
    }),
  )
  expect(backup.lists.words).toHaveLength(1)
  expect(backup.lists.texts).toEqual([])
  expect(backup.isIncomplete).toBe(true)
  expect(backup.createdAt).toBeNull()
})

test('an old backup with nonsense in it can be read', async () => {
  const backup = await readJson({
    format: 'cipai-backup',
    version: 3,
    words: [
      null,
      5,
      { directions: 'none' },
      { charText: '好', directions: [0] },
    ],
    knownWords: { a: 1 },
    texts: null,
  })
  expect(backup).toMatchObject({
    lists: { words: [null, 5, {}, { charText: '好' }], texts: [] },
  })
})

describe('parts', () => {
  const EMPTY: BackupLists = {
    tags: [],
    words: [],
    knownWords: [],
    texts: [],
    skippedWords: [],
    lists: [],
    grammar: [],
    grammarSentences: [],
  }
  const bytesOf = (value: unknown) =>
    new TextEncoder().encode(JSON.stringify(value)).length

  test('are small, begin with the tags and lose nothing', () => {
    const lists = {
      ...EMPTY,
      words: Array.from({ length: 3000 }, (_, id) => ({
        id,
        text: '骆驼'.repeat(100),
      })),
      tags: [{ name: 'a' }],
      skippedWords: [{ id: 1 }],
    }
    const parts = toParts(lists)
    expect(parts.length).toBeGreaterThan(3)
    for (const part of parts)
      expect(bytesOf(part)).toBeLessThan(MAX_PART_BYTES + 1000)
    expect(parts[0]!.tags).toEqual(lists.tags)
    expect(parts.flatMap((part) => part.words ?? [])).toEqual(lists.words)
    expect(parts.at(-1)!.skippedWords).toEqual(lists.skippedWords)
  })

  test('share the explanations of a text that is too large', () => {
    const explanations = Array.from({ length: 50 }, (_, id) => ({
      id,
      text: 'x'.repeat(100),
    }))
    const text = { content: '好', explanations }
    const texts = toParts({ ...EMPTY, texts: [text] }, 2000).flatMap(
      (part) => (part.texts ?? []) as (typeof text)[],
    )
    expect(texts.length).toBeGreaterThan(3)
    expect(texts.every(({ content }) => content === '好')).toBe(true)
    expect(texts.flatMap((part) => part.explanations)).toEqual(explanations)
  })

  test('share the words of a list that is too long', () => {
    const words = (from: number) =>
      Array.from({ length: 100 }, (_, i) => ({ charText: `${from + i}` }))
    const list = {
      name: 'Book',
      words: words(0),
      sections: [
        { name: 'One', words: words(100) },
        { name: 'None', words: [] },
      ],
    }
    const parts = toParts({ ...EMPTY, lists: [list] }, 1000)
    expect(parts.length).toBeGreaterThan(3)
    for (const part of parts) expect(bytesOf(part)).toBeLessThan(1500)
    const lists = parts.flatMap((part) => (part.lists ?? []) as (typeof list)[])
    expect(new Set(lists.map(({ name }) => name))).toEqual(new Set(['Book']))
    // first all sections, so that they keep their order and empty ones are not lost
    expect(lists[0]!.sections.map(({ name }) => name)).toEqual(['One', 'None'])
    expect(lists.flatMap((part) => part.words)).toEqual(list.words)
    expect(
      lists.flatMap((part) => part.sections.flatMap((s) => s.words)),
    ).toEqual(list.sections[0]!.words)
  })

  test('do not exist for an empty backup', () => {
    expect(toParts(EMPTY)).toEqual([])
  })
})
