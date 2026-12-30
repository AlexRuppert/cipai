import { updateCharacters } from '@/server/admin/update-dictionary'
import { CharactersService } from '@/server/api/dictionary/characters/characters.service'
import { loadCharacterComponentSeeds, loadCharacterSeeds } from './seed-files'

/** Those that exist stay as they are. */
export async function createAllCharacters(): Promise<number> {
  const added = await CharactersService.addCharacters(
    await loadCharacterSeeds(),
  )
  await CharactersService.addCharacterComponents(
    await loadCharacterComponentSeeds(),
  )
  return added
}

export const updateAllCharacters = async () =>
  updateCharacters(
    await loadCharacterSeeds(),
    await loadCharacterComponentSeeds(),
  )
