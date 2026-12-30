import {
  updateDictionary,
  type DictionaryUpdate,
} from '@/server/admin/update-dictionary'
import { PhrasesService } from '@/server/api/dictionary/phrases/phrases.service'
import { addExtraEntries, EXTRA_ENTRIES } from './extra-entries'
import { loadPhraseSeeds } from './seed-files'

/** Fills an empty dictionary. Entries that exist stay as they are. */
export async function createAllPhrases(): Promise<number> {
  const added = await PhrasesService.addPhrases(await loadPhraseSeeds())
  await addExtraEntries()
  return added.length
}

export const updateAllPhrases = async (): Promise<DictionaryUpdate> =>
  updateDictionary([...(await loadPhraseSeeds()), ...EXTRA_ENTRIES])
