import type { WordFamily } from '@/lib/characters/word-family'
import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
import { invoke } from './ai'
import { parseWordFamily, wordFamilyRequest } from './parseWordFamily'

const MAX_TOKENS = 300

export async function askWordFamily(
  character: CharacterDto.Output.Get,
): Promise<WordFamily> {
  const response = await invoke(
    'wordFamily',
    JSON.stringify(wordFamilyRequest(character)),
    MAX_TOKENS,
  )
  return parseWordFamily(response, character)
}
