import { PhrasesService } from '@/server/api/dictionary/phrases/phrases.service'
import { loadPhraseSeeds } from './seed-files'

export async function createAllPhrases(update = false) {
  const merged = await loadPhraseSeeds()

  const inserted = await PhrasesService.addPhrases(merged, update)
  return inserted
}
