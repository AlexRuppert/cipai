import { mainMeanings } from '@/lib/dictionary/meanings'
import { statusOf } from '@/lib/reader/reading'
import { collectCharacters } from '@/lib/suggestions/shared-characters'
import { shuffle } from '@/lib/training/certainty'
import db from '@/server/db/connection'
import { listed } from '@/server/db/listed'
import { phrasesTable } from '@/server/db/schema'
import { inArray } from 'drizzle-orm'
import { mapProp } from '../collection'
import type { LibraryWord } from './own-words'

/** Enough to show AI what the user can read. More would cost tokens each time. */
const KNOWN_SAMPLE = 150

export const statusOfOwn = ({ level, isMarked }: LibraryWord) =>
  statusOf({ level, isKnown: isMarked })

/** What AI is told about the words that the user knows. */
export function knownMaterial(words: LibraryWord[]) {
  const known = words.filter((word) => statusOfOwn(word) === 'known')
  return {
    knownWords: known.length,
    knownCharacters: collectCharacters(known).size,
    known: mapProp(shuffle(known).slice(0, KNOWN_SAMPLE), 'charText'),
  }
}

/** The words with their main meanings, for AI. */
export function describeWords(
  words: Pick<LibraryWord, 'id' | 'charText' | 'pinyinText'>[],
) {
  const meanings = new Map(
    db
      .select({
        id: phrasesTable.id,
        definitions: phrasesTable.definitions,
        explanation: phrasesTable.explanation,
      })
      .from(phrasesTable)
      .where(inArray(phrasesTable.id, listed(mapProp(words, 'id'))))
      .all()
      .map((phrase) => [phrase.id, mainMeanings(phrase)]),
  )
  return words.map(({ id, charText, pinyinText }) => ({
    word: charText,
    pinyin: pinyinText,
    meaning: (meanings.get(id) ?? []).join('; '),
  }))
}
