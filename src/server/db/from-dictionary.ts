import { lt, eq, or } from 'drizzle-orm'
import { ORIGINAL_SOURCE, phrasesTable } from './schema'

/** The rank of all entries that are not from the source dictionary. */
export const UNRANKED = 999_999

/**
 * Entries whose Hanzi and pinyin come from the source dictionary, so they can be trusted.
 * Their source is AI once it filled in an example or measure word, but unlike entries
 * that AI wrote they have a frequency rank.
 */
export const isFromDictionary = or(
  eq(phrasesTable.source, ORIGINAL_SOURCE),
  lt(phrasesTable.rank, UNRANKED),
)
