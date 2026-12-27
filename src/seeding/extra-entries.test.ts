import { PhrasesService } from '@/server/api/dictionary/phrases/phrases.service'
import db from '@/server/db/connection'
import { ORIGINAL_SOURCE, phrasesTable } from '@/server/db/schema'
import { createUser, phraseInput } from '@/test/api'
import { expect, test } from 'bun:test'
import { inArray } from 'drizzle-orm'
import { addExtraEntries, EXTRA_ENTRIES } from './extra-entries'

const texts = EXTRA_ENTRIES.map(({ charText }) => charText)
const isExtra = inArray(phrasesTable.charText, texts)
const stored = () => db.select().from(phrasesTable).where(isExtra).all()

test('a dictionary that was not seeded yet stays empty', async () => {
  await PhrasesService.clearPhrases()
  await addExtraEntries()
  expect(await db.$count(phrasesTable)).toBe(0)
})

test('missing entries are added once, and those of AI stay', async () => {
  const user = await createUser()
  const [ofAi, ...others] = EXTRA_ENTRIES
  await user.request('POST', '/dictionary/phrases', {
    phrases: [
      {
        ...phraseInput(ofAi.charText, ofAi.pinyinText, 'by AI'),
        source: 'LLM',
      },
    ],
  })
  await addExtraEntries()
  await addExtraEntries()
  const rows = stored()
  expect(rows).toHaveLength(EXTRA_ENTRIES.length)
  const kept = rows.find(({ charText }) => charText === ofAi.charText)
  expect(kept?.definitions).toEqual(['by AI'])
  for (const { charText, definitions, rank } of others)
    expect(rows.find((row) => row.charText === charText)).toMatchObject({
      definitions,
      rank,
      source: ORIGINAL_SOURCE,
    })
  const [found] = await PhrasesService.searchPhrases(
    'electric scooter',
    user.id,
  )
  expect(found.charText).toBe('电动车')
})
