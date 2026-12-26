import { LocalDictionaryApi } from '@/lib/api/dictionary'
import { askCharacterAid } from '@/lib/llm/memoryAid'
import { characterAidRequest } from '@/lib/llm/parseMemoryAid'
import { askWordFamily } from '@/lib/llm/wordFamily'
import { writableRaw } from '@/lib/svelte.svelte'
import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
import { llmApiKey } from './app'

type Character = CharacterDto.Output.Get

interface Known<T> {
  /** Null once it was deleted. */
  answer?: T | null
  isLoading?: boolean
  /** Asked without a key. */
  needsKey?: boolean
  error?: string
}

/** What AI says about a character in one reading, saved for everyone. */
function createSharedAnswer<T>({
  saved,
  ask,
  save,
}: {
  saved: (character: Character) => T | null
  /** `current` is the answer to be replaced. */
  ask: (character: Character, current: T | null) => Promise<T>
  save: (character: Character, answer: T | null) => Promise<boolean>
}) {
  /** Asked for since the app was opened, by key of the character, which includes the reading. */
  const known = writableRaw<ReadonlyMap<string, Known<T>>>(new Map())

  function remember(key: string, news: Known<T>) {
    const answer = known.value.get(key)?.answer
    known.value = new Map(known.value).set(key, { answer, ...news })
  }

  /** Use this wherever the answer is shown, so that a new one appears at once. */
  function answerFor(character: Character): T | null {
    const answer = known.value.get(character.key)?.answer
    return answer === undefined ? saved(character) : answer
  }

  return {
    answerFor,
    stateOf: ({ key }: Character) => known.value.get(key),

    /** Costs the user tokens, so call it only for a tap. */
    async ask(character: Character) {
      const { key } = character
      if (known.value.get(key)?.isLoading) return
      if (!llmApiKey.value) return remember(key, { needsKey: true })
      remember(key, { isLoading: true })
      try {
        const answer = await ask(character, answerFor(character))
        // shown even if saving fails, because it is paid for
        remember(key, { answer })
        await save(character, answer)
      } catch (error) {
        remember(key, {
          error: error instanceof Error ? error.message : 'Unknown error',
        })
      }
    },

    async remove(character: Character) {
      if (await save(character, null)) remember(character.key, { answer: null })
    },
  }
}

export type SharedAnswer = Pick<
  ReturnType<typeof createSharedAnswer>,
  'stateOf' | 'ask' | 'remove'
>

export const characterAids = createSharedAnswer({
  saved: ({ memoryAid }) => memoryAid,
  ask: (character, current) =>
    askCharacterAid(characterAidRequest(character, current)),
  save: LocalDictionaryApi.saveMemoryAid,
})

export const wordFamilies = createSharedAnswer({
  saved: ({ wordFamily }) => wordFamily,
  ask: askWordFamily,
  save: LocalDictionaryApi.saveWordFamily,
})
