import { CharactersService } from '@/server/api/dictionary/characters/characters.service'
import { loadCharacterSeeds } from './seed-files'

export async function createAllCharacters() {
  const merged = await loadCharacterSeeds()
  const inserted = await CharactersService.addCharacters(merged)
  return inserted
}
