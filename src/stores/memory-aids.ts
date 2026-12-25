import { LocalDictionaryApi } from '@/lib/api/dictionary'
import { onOtherUser } from '@/lib/auth/user-change'
import { askMemoryAid } from '@/lib/llm/memoryAid'
import { memoryAidRequest } from '@/lib/llm/parseMemoryAid'
import { readingsIn } from '@/lib/suggestions/shared-characters'
import { writableRaw } from '@/lib/svelte.svelte'
import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { llmApiKey } from './app'
import { knownCharacters, loadKnownCharacters } from './known-characters'

type Card = FlashcardDto.Output.Get

interface Suggestion {
  /** The last one, so that the next is different. */
  aid?: string
  /** It arrived after the form was closed, so nobody has seen it. */
  isUnseen?: boolean
  isLoading?: boolean
  /** Asked without a key. */
  needsKey?: boolean
  error?: string
}

/** Asked for since the app was opened, by id of the card. Saved only with the note. */
const suggestions = writableRaw<ReadonlyMap<number, Suggestion>>(new Map())

onOtherUser(() => (suggestions.value = new Map()))

const remember = (id: number, suggestion: Suggestion) =>
  (suggestions.value = new Map(suggestions.value).set(id, suggestion))

export const memoryAidState = (id: number) => suggestions.value.get(id)

/** The suggestion that nobody has seen yet, which then counts as seen. */
export function takeMemoryAid(id: number): string | undefined {
  const { aid, isUnseen } = suggestions.value.get(id) ?? {}
  if (!aid || !isUnseen) return undefined
  remember(id, { aid })
  return aid
}

/** Costs the user tokens, so call it only for a tap. `takeMemoryAid` has the answer. */
export async function suggestMemoryAid({ id, phrase }: Card) {
  const { aid: last, isUnseen, isLoading } = suggestions.value.get(id) ?? {}
  if (isLoading || isUnseen) return
  if (!llmApiKey.value) return remember(id, { aid: last, needsKey: true })
  remember(id, { aid: last, isLoading: true })
  try {
    const chars = [...new Set(readingsIn(phrase).map(({ char }) => char))]
    // without either the answer only fits less well
    const [entries] = await Promise.all([
      LocalDictionaryApi.getCharacters(chars).catch(() => []),
      loadKnownCharacters().catch(() => undefined),
    ])
    const aid = await askMemoryAid(
      memoryAidRequest(phrase, knownCharacters.value, entries, last),
    )
    remember(id, { aid, isUnseen: true })
  } catch (error) {
    remember(id, {
      aid: last,
      error: error instanceof Error ? error.message : 'Unknown error',
    })
  }
}
