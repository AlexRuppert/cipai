import {
  cleanCorrection,
  contentOf,
  findProblem,
  type Correction,
  type EntryContent,
} from '@/lib/dictionary/entry-content'
import {
  convertPinyinToToneMarks,
  normalizePinyin,
} from '@/lib/dictionary/pinyin'
import { PhraseMaintenance } from '@/server/api/dictionary/phrases/phraseMaintenance'
import { PhrasesService } from '@/server/api/dictionary/phrases/phrases.service'
import db from '@/server/db/connection'
import {
  flashcardsTable,
  ORIGINAL_SOURCE,
  phrasesTable,
  phrasesToSegmentsTable,
} from '@/server/db/schema'
import { eq } from 'drizzle-orm'

/** Its message says all that is needed, so the CLI prints it without a stack trace. */
export class Refusal extends Error {}

const readingOf = (pinyinText: string) =>
  `${pinyinText} (${convertPinyinToToneMarks(pinyinText)})`

/** The only entry with these Hanzi, also a retired one. Explains if there is none or several. */
function findEntry(charText: string, pinyin?: string) {
  const all = db
    .select()
    .from(phrasesTable)
    .where(eq(phrasesTable.charText, charText.trim()))
    .all()
  if (!all.length) throw new Refusal(`There is no entry ${charText}.`)

  const wanted = pinyin && normalizePinyin(pinyin)
  const found = wanted ? all.filter((e) => e.pinyinText === wanted) : all
  if (found.length === 1) return found[0]
  const readings = all.map((e) => readingOf(e.pinyinText)).join(', ')
  throw new Refusal(
    wanted
      ? `There is no entry ${charText} with the pinyin ${wanted}, only ${readings}.`
      : `${charText} has several entries. Choose one with --pinyin: ${readings}.`,
  )
}

export async function describeEntry(charText: string, pinyin?: string) {
  const entry = findEntry(charText, pinyin)
  return {
    key: entry.key,
    charText: entry.charText,
    pinyin: readingOf(entry.pinyinText),
    source: entry.source,
    isCorrected: entry.isCorrected,
    isRetired: entry.isRetired,
    /** Of all users. */
    flashcards: await db.$count(
      flashcardsTable,
      eq(flashcardsTable.phraseId, entry.id),
    ),
    longerPhrases: await db.$count(
      phrasesToSegmentsTable,
      eq(phrasesToSegmentsTable.segmentId, entry.id),
    ),
    content: contentOf(PhrasesService.mapDbToDtoPhrase(entry)),
  }
}
export type EntryDescription = Awaited<ReturnType<typeof describeEntry>>

/** Corrects any entry, also an original one. Without `isConfirmed` nothing is saved. */
export async function correctEntry(
  { charText, pinyin }: { charText: string; pinyin?: string },
  correction: Correction,
  isConfirmed: boolean,
): Promise<{ entry: EntryDescription; after: EntryContent }> {
  const entry = await describeEntry(charText, pinyin)
  const changes = cleanCorrection(correction)
  if (!Object.keys(changes).length) {
    throw new Refusal('Say what to change, for example with --meaning.')
  }
  const problem = findProblem(changes)
  if (problem) throw new Refusal(problem)
  if (isConfirmed) PhraseMaintenance.correctPhrase(entry.key, changes)
  return { entry, after: { ...entry.content, ...changes } }
}

/**
 * Deletes an AI or custom entry, or retires it while something uses it. Without
 * `isConfirmed` it only says which of the two would happen.
 */
export async function deleteEntry(
  { charText, pinyin }: { charText: string; pinyin?: string },
  isConfirmed: boolean,
): Promise<{ entry: EntryDescription; result: 'removed' | 'retired' }> {
  const entry = await describeEntry(charText, pinyin)
  if (entry.source === ORIGINAL_SOURCE) {
    throw new Refusal(
      `${charText} is an original entry. These cannot be deleted, because seeding would bring them back. Correct it instead.`,
    )
  }
  const isUsed = entry.flashcards + entry.longerPhrases > 0
  const expected = isUsed ? 'retired' : 'removed'
  const result = isConfirmed
    ? PhraseMaintenance.deletePhrase(entry.key)
    : expected
  return { entry, result: result ?? expected }
}
