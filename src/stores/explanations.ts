import { LocalDictionaryApi } from '@/lib/api/dictionary'
import type { Explanation } from '@/lib/dictionary/explanation'
import { contentOf, type EntryContent } from '@/lib/dictionary/entry-content'
import { explainWord } from '@/lib/llm/explainWord'
import { writableRaw } from '@/lib/svelte.svelte'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import { llmApiKey } from './app'
import { rememberCorrection } from './corrections'

interface Known {
  /** Null once it was deleted. */
  explanation?: Explanation | null
  source?: string
  isLoading?: boolean
  /** Asked without a key. */
  needsKey?: boolean
  error?: string
}

/**
 * Asked for since the app was opened, by key of the entry. Kept here and not in the card, so
 * that an answer is not lost when its card is scrolled away or the screen is left.
 */
const known = writableRaw<ReadonlyMap<string, Known>>(new Map())

function remember(key: string, news: Known) {
  const { explanation, source } = known.value.get(key) ?? {}
  known.value = new Map(known.value).set(key, { explanation, source, ...news })
}

export const explanationState = (key: string) => known.value.get(key)

/** Use this wherever an entry is shown, so that what AI added appears at once. */
export function withExplanation(
  phrase: PhraseDto.Output.Get,
): PhraseDto.Output.Get {
  const { explanation, source } = known.value.get(phrase.key) ?? {}
  if (explanation === undefined && !source) return phrase
  return {
    ...phrase,
    source: source ?? phrase.source,
    ...(explanation !== undefined && { explanation }),
  }
}

/** Costs the user tokens, so call it only for a tap. */
export async function explain(phrase: PhraseDto.Output.Get) {
  const { key } = phrase
  if (known.value.get(key)?.isLoading) return
  if (!llmApiKey.value) return remember(key, { needsKey: true })
  remember(key, { isLoading: true })
  try {
    const { explanation, ...additions } = await explainWord(phrase)
    remember(key, { explanation })

    const before = contentOf(phrase)
    const result = await LocalDictionaryApi.saveExplanation(
      key,
      explanation,
      additions,
    )
    // an answer of AI search has contents of its own, even if the dictionary has the word
    const isEntry = result.status === 'saved' && phrase.id > 0
    if (isEntry) remember(key, { source: result.phrase.source })
    rememberCorrection(
      key,
      before,
      isEntry
        ? contentOf(result.phrase)
        : contentOf({ ...before, ...additions }),
    )
  } catch (error) {
    remember(key, {
      error: error instanceof Error ? error.message : 'Unknown error',
    })
  }
}

/** Keeps an example that AI wrote anyway, if the dictionary has the word but no example. */
export async function fillExample(
  key: string,
  example: NonNullable<EntryContent['example']>,
) {
  const result = await LocalDictionaryApi.saveExplanation(key, undefined, {
    example,
  })
  if (result.status !== 'saved' || result.phrase.source !== 'LLM') return
  const { phrase } = result
  remember(key, { ...known.value.get(key), source: phrase.source })
  rememberCorrection(
    key,
    contentOf({ ...phrase, example: null }),
    contentOf(phrase),
  )
}

export async function deleteExplanation(key: string) {
  const { status } = await LocalDictionaryApi.saveExplanation(key, null)
  if (status !== 'failed') remember(key, { explanation: null })
}
