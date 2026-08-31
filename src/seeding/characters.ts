import { CharactersService } from '@/server/api/dictionary/characters/characters.service'
import { loadCharacterComponentSeeds, loadCharacterSeeds } from './seed-files'

export async function createAllCharacters() {
  const inserted = await CharactersService.addCharacters(
    await loadCharacterSeeds(),
  )
  const insertedComponents = await CharactersService.addCharacterComponents(
    await loadCharacterComponentSeeds(),
  )
  return { inserted, insertedComponents }
}
