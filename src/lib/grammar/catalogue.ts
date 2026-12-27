import catalogue from '@/assets/data/grammar/catalogue.json'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import { pointsAbout, type CatalogueEntry, type Chapter } from './grammar'

/** Part of what the app loads at the start, so it must not import the texts. */
export const chapters: Chapter[] = catalogue

const entries: ReadonlyMap<string, CatalogueEntry> = new Map(
  chapters.flatMap(({ points }) => points).map((entry) => [entry.id, entry]),
)

export const entryOf = (id: string) => entries.get(id)

/** Only the names of the files are used; the texts are loaded with `points.ts`. */
const written = new Set(
  Object.keys(import.meta.glob('@/assets/data/grammar/points/*.json')).map(
    (path) => path.replace(/^.*\/|\.json$/g, ''),
  ),
)

/** Whether the point has a text to open. */
export const isWritten = (id: string) => written.has(id)

export const writtenAbout = (
  word: Pick<PhraseDto.Output.Get, 'charText' | 'pinyinText'>,
) => pointsAbout(word, chapters).filter(({ id }) => isWritten(id))
