import db from '@/server/db/connection'
import { ORIGINAL_SOURCE, phrasesTable } from '@/server/db/schema'
import { eq } from 'drizzle-orm'
import type { TestUser } from './api'

const WORDS = 4000
/** What one request accepts, with room to spare. */
const STEP = 1000

/** Marks the most frequent words as known, for a library of about 1,700 characters. */
export async function addLargeLibrary(user: TestUser) {
  const words = db
    .select({ id: phrasesTable.id })
    .from(phrasesTable)
    .where(eq(phrasesTable.source, ORIGINAL_SOURCE))
    .orderBy(phrasesTable.rank, phrasesTable.id)
    .limit(WORDS)
    .all()
  for (let from = 0; from < words.length; from += STEP) {
    const phraseIds = words.slice(from, from + STEP).map(({ id }) => id)
    const { status } = await user.request('PUT', '/reader/known', {
      phraseIds,
      isKnown: true,
    })
    if (status !== 200) throw new Error(`Words were not added: ${status}`)
  }
}
