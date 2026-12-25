import { inPractice, isExcluded, SKILLS } from '@/lib/flashcard/directions'
import { levelOf } from '@/lib/flashcard/filter'
import db from '@/server/db/connection'
import {
  flashcardDirectionsTable,
  flashcardsTable,
  knownPhrasesTable,
} from '@/server/db/schema'
import { createUser, phraseInput } from '@/test/api'
import { eq } from 'drizzle-orm'
import { expect, test } from 'bun:test'
import { PhrasesService } from '../dictionary/phrases/phrases.service'
import { ReaderService } from '../reader/reader.service'
import { ownTexts, ownWords } from './own-words'

/** Always the same numbers, so that a failure can be repeated. */
let seed = 7
const random = (below: number) => {
  seed = (seed * 16807) % 2147483647
  return seed % below
}

const COUNT = 300
const words = Array.from({ length: COUNT }, (_, i) =>
  phraseInput(`麤${String.fromCodePoint(0x4e00 + i)}`, 'cu1cu1', `word ${i}`),
)

test('the database finds the same levels as the rule for the screens', async () => {
  const user = await createUser()
  const other = await createUser()
  const phraseIds = (await PhrasesService.addPhrases(words)).map(({ id }) => id)
  for (const { request } of [user, other])
    await request('POST', '/flashcards/many', { phraseIds })

  const read = () =>
    db
      .select()
      .from(flashcardDirectionsTable)
      .innerJoin(
        flashcardsTable,
        eq(flashcardsTable.id, flashcardDirectionsTable.flashcardId),
      )
      .where(eq(flashcardsTable.userId, user.id))
      .all()
  for (const { flashcard_directions: direction } of read())
    db.update(flashcardDirectionsTable)
      .set({
        // every fifth word is excluded
        isActive: direction.flashcardId % 5 > 0 && random(3) > 0,
        reps: random(3),
        state: (['new', 'learning', 'reviewing', 'relearning'] as const)[
          random(4)
        ]!,
        stability: random(300) / 2,
      })
      .where(eq(flashcardDirectionsTable.id, direction.id))
      .run()

  const cards = Map.groupBy(read(), ({ flashcards }) => flashcards.phraseId)
  const expected = new Map(
    [...cards].map(([id, rows]) => {
      const all = rows.map((row) => row.flashcard_directions)
      if (isExcluded(all)) {
        const reviewed = all.filter(({ reps }) => reps > 0)
        const read = reviewed.filter((d) => d.direction.startsWith('hanzi'))
        return [id, levelOf(read.length ? read : reviewed)]
      }
      const reading = inPractice(all, SKILLS[0]!.name)
      return [id, levelOf(reading.length ? reading : inPractice(all))]
    }),
  )
  expect(expected.size).toBe(COUNT)
  expect(new Set(expected.values()).size).toBe(5)

  const levels = await ReaderService.levels(phraseIds, user.id)
  const own = ownWords(user.id)
  expect(own).toHaveLength(COUNT)
  for (const [id, level] of expected) expect(levels.get(id)).toBe(level)
  for (const { id, level } of own) expect(level).toBe(expected.get(id)!)
  expect(ownWords(other.id).every(({ level }) => level === 0)).toBe(true)
})

test('words without a flashcard are listed once and last', async () => {
  const user = await createUser()
  const ids = (await PhrasesService.addPhrases(words.slice(0, 3))).map(
    ({ id }) => id,
  )
  await user.request('POST', '/flashcards/many', { phraseIds: ids.slice(0, 2) })
  db.insert(knownPhrasesTable)
    .values(ids.slice(1).map((phraseId) => ({ userId: user.id, phraseId })))
    .run()
  const own = ownWords(user.id)
  expect(own.map(({ isMarked }) => isMarked)).toEqual([false, true, true])
  expect(own.map(({ level }) => level)).toEqual([0, 0, null])
  expect(own.at(-1)).toMatchObject({ id: ids[2]!, hasFlashcards: false })
  expect(ownTexts(user.id)).toHaveLength(3)
})
