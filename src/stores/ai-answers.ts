import { errorText } from '@/lib/error-text'
import { writableRaw } from '@/lib/svelte.svelte'
import { llmApiKey } from './app'

/** What became of a question to AI. */
export interface AiStatus {
  isLoading?: boolean
  /** Asked without a key. */
  needsKey?: boolean
  error?: string
}

export interface AiState<T> extends AiStatus {
  /** Null once it was deleted. */
  answer?: T | null
}

/**
 * What AI was asked for since the app was opened, by a key. It is kept in a store and not in
 * the component, so that an answer is not lost when its card is scrolled away or the screen is left.
 */
export function createAnswers<T>() {
  const known = writableRaw<ReadonlyMap<string, AiState<T>>>(new Map())
  /** Changes when all is forgotten, so that nobody gets the answers of another user. */
  let owner = {}

  /** The answer stays unless there is a new one. */
  function remember(key: string, news: AiState<T>) {
    const answer = known.value.get(key)?.answer
    known.value = new Map(known.value).set(key, { answer, ...news })
  }

  return {
    /** All of them, to compare or replace. */
    known,
    remember,
    stateOf: (key: string) => known.value.get(key),

    forget() {
      owner = {}
      known.value = new Map()
    },

    /** Costs the user tokens, so call it only for a tap. Undefined if there is no answer. */
    async ask(key: string, request: () => Promise<T>): Promise<T | undefined> {
      if (known.value.get(key)?.isLoading) return undefined
      if (!llmApiKey.value) {
        remember(key, { needsKey: true })
        return undefined
      }
      const asked = owner
      remember(key, { isLoading: true })
      try {
        const answer = await request()
        if (asked !== owner) return undefined
        remember(key, { answer })
        return answer
      } catch (error) {
        if (asked === owner) remember(key, { error: errorText(error) })
        return undefined
      }
    },
  }
}
