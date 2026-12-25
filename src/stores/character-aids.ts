import { LocalDictionaryApi } from '@/lib/api/dictionary'
import { askCharacterAid } from '@/lib/llm/memoryAid'
import { characterAidRequest } from '@/lib/llm/parseMemoryAid'
import { writableRaw } from '@/lib/svelte.svelte'
import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
import { llmApiKey } from './app'

type Character = CharacterDto.Output.Get

interface Known {
  /** Null once it was deleted. */
  memoryAid?: string | null
  isLoading?: boolean
  /** Asked without a key. */
  needsKey?: boolean
  error?: string
}

/** Asked for since the app was opened, by key of the character, which includes the reading. */
const known = writableRaw<ReadonlyMap<string, Known>>(new Map())

function remember(key: string, news: Known) {
  const memoryAid = known.value.get(key)?.memoryAid
  known.value = new Map(known.value).set(key, { memoryAid, ...news })
}

export const characterAidState = (key: string) => known.value.get(key)

/** Use this wherever a memory aid is shown, so that a new one appears at once. */
export function withMemoryAid(character: Character): Character {
  const memoryAid = known.value.get(character.key)?.memoryAid
  return memoryAid === undefined ? character : { ...character, memoryAid }
}

/** Costs the user tokens, so call it only for a tap. Saved for everyone. */
export async function askForCharacterAid(character: Character) {
  const { key } = character
  if (known.value.get(key)?.isLoading) return
  if (!llmApiKey.value) return remember(key, { needsKey: true })
  remember(key, { isLoading: true })
  try {
    const memoryAid = await askCharacterAid(
      characterAidRequest(character, withMemoryAid(character).memoryAid),
    )
    // shown even if saving fails, because it is paid for
    remember(key, { memoryAid })
    await LocalDictionaryApi.saveMemoryAid(character, memoryAid)
  } catch (error) {
    remember(key, {
      error: error instanceof Error ? error.message : 'Unknown error',
    })
  }
}

export async function deleteCharacterAid(character: Character) {
  if (await LocalDictionaryApi.saveMemoryAid(character, null))
    remember(character.key, { memoryAid: null })
}
