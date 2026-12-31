import { PhrasesService } from '@/server/api/dictionary/phrases/phrases.service'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import db from '@/server/db/connection'
import { phrasesTable } from '@/server/db/schema'

/**
 * Official HSK words that CC-CEDICT lacks. The ranks are those of comparable words. Where
 * an entry was added before, only `seed phrases --update` changes it.
 */
export const EXTRA_ENTRIES: PhraseDto.Input.Post[] = [
  {
    charText: '致力于',
    pinyinText: 'zhi4li4yu2',
    hsk: 7,
    rank: 9000,
    partsOfSpeech: ['verb'],
    definitions: ['to be devoted to; to work for (a goal)'],
  },
  {
    charText: '不予',
    pinyinText: 'bu4yu3',
    hsk: 7,
    rank: 15000,
    partsOfSpeech: ['verb'],
    definitions: ['to refuse to; not to grant (approval etc)'],
  },
]

/** Adds those that are missing. An empty dictionary stays empty, because it is not seeded yet. */
export async function addExtraEntries(): Promise<void> {
  const any = db.select({ id: phrasesTable.id }).from(phrasesTable).limit(1)
  if (any.get()) await PhrasesService.addPhrases(EXTRA_ENTRIES)
}
