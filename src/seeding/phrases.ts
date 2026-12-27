import { PhrasesService } from '@/server/api/dictionary/phrases/phrases.service'
import { addExtraEntries } from './extra-entries'
import { loadPhraseSeeds } from './seed-files'

export async function createAllPhrases(update = false) {
  const merged = await loadPhraseSeeds()

  const inserted = await PhrasesService.addPhrases(merged, update)
  await addExtraEntries()
  return inserted
}
