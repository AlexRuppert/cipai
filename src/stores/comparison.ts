import { getKey } from '@/lib/dictionary/dictionary'
import { compareWords } from '@/lib/llm/compareWords'
import type { ComparedWord, Comparison } from '@/lib/llm/parseComparison'
import { comparisonKey } from '@/lib/llm/word-selection'
import { writableRaw } from '@/lib/svelte.svelte'
import { llmApiKey } from './app'
import { fillExample } from './explanations'

interface State {
  isLoading?: boolean
  comparison?: Comparison
  error?: string
}

/** Chosen in search and library to be compared. */
export const wordsToCompare = writableRaw<ComparedWord[]>([])

/** The words whose comparison is open; App.svelte shows it. */
export const comparedWords = writableRaw<ComparedWord[] | null>(null)

/** Comparisons are not saved, only kept while the app is open. */
const states = writableRaw<ReadonlyMap<string, State>>(new Map())

export const comparisonState = (words: ComparedWord[]) =>
  states.value.get(comparisonKey(words))

function remember(key: string, state: State) {
  states.value = new Map(states.value).set(key, state)
}

/** Costs the user tokens, so call it only for a tap. */
export async function askComparison(words: ComparedWord[]) {
  const key = comparisonKey(words)
  if (!llmApiKey.value || states.value.get(key)?.isLoading) return
  remember(key, { isLoading: true })
  try {
    const comparison = await compareWords(words)
    remember(key, { comparison })
    for (const { charText, pinyinText, example } of comparison.words)
      if (example) void fillExample(getKey(charText, pinyinText), example)
  } catch (error) {
    remember(key, {
      error: error instanceof Error ? error.message : 'Unknown error',
    })
  }
}

/** Opens the comparison, and asks AI only if it is not known yet. */
export function openComparison(entries: ComparedWord[]) {
  const words = entries.map(({ charText, pinyinText }) => ({
    charText,
    pinyinText,
  }))
  comparedWords.value = words
  if (!comparisonState(words)?.comparison) askComparison(words)
}
