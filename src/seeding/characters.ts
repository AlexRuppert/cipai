import { CharactersService } from '@/server/api/dictionary/characters/characters.service'
import { loadCharacterComponentSeeds, loadCharacterSeeds } from './seed-files'

export async function createAllCharacters(update = false) {
  const inserted = await CharactersService.addCharacters(
    await loadCharacterSeeds(),
    update,
  )
  const insertedComponents = await CharactersService.addCharacterComponents(
    await loadCharacterComponentSeeds(),
  )
  return { inserted, insertedComponents }
}
