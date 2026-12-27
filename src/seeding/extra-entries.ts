import { PhrasesService } from '@/server/api/dictionary/phrases/phrases.service'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import db from '@/server/db/connection'
import { phrasesTable } from '@/server/db/schema'

/**
 * Words that the dictionary package lacks. The ranks are those of comparable words.
 * Changing an entry here does not change it where it was added before.
 */
export const EXTRA_ENTRIES: PhraseDto.Input.Post[] = [
  {
    charText: '只有',
    pinyinText: 'zhi3you3',
    hsk: 3,
    rank: 400,
    definitions: ['only', 'there is only', 'only if (often with 才[cái])'],
  },
  {
    charText: '大赛',
    pinyinText: 'da4sai4',
    hsk: 4,
    rank: 3500,
    definitions: ['major competition', 'contest'],
  },
  {
    charText: '电动车',
    pinyinText: 'dian4dong4che1',
    hsk: 4,
    rank: 4300,
    measureWord: '辆',
    definitions: ['electric scooter', 'e-bike', 'electric vehicle'],
  },
  {
    charText: '起到',
    pinyinText: 'qi3dao4',
    hsk: 4,
    rank: 3000,
    definitions: ['to have (an effect)', 'to play (a role)'],
  },
]

/** Adds those that are missing. An empty dictionary stays empty, because it is not seeded yet. */
export async function addExtraEntries(): Promise<void> {
  const any = db.select({ id: phrasesTable.id }).from(phrasesTable).limit(1)
  if (any.get()) await PhrasesService.addPhrases(EXTRA_ENTRIES)
}
