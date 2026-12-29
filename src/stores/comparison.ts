import { getKey } from '@/lib/dictionary/dictionary'
import { compareWords } from '@/lib/llm/compareWords'
import type { ComparedWord } from '@/lib/llm/parseComparison'
import { comparisonKey } from '@/lib/llm/word-selection'
import { writableRaw } from '@/lib/svelte.svelte'
import { createAnswers } from './ai-answers'
import { fillExample } from './explanations'

/** Chosen in search and library to be compared. */
export const wordsToCompare = writableRaw<ComparedWord[]>([])

/** The words whose comparison is open; App.svelte shows it. */
export const comparedWords = writableRaw<ComparedWord[] | null>(null)

/** Comparisons are not saved, only kept while the app is open. */
const answers = createAnswers<Awaited<ReturnType<typeof compareWords>>>()

export const comparisonState = (words: ComparedWord[]) =>
  answers.stateOf(comparisonKey(words))

/** Costs the user tokens, so call it only for a tap. */
export async function askComparison(words: ComparedWord[]) {
  const comparison = await answers.ask(comparisonKey(words), () =>
    compareWords(words),
  )
  for (const { charText, pinyinText, example } of comparison?.words ?? [])
    if (example) void fillExample(getKey(charText, pinyinText), example)
}

/** Opens the comparison, and asks AI only if it is not known yet. */
export function openComparison(entries: ComparedWord[]) {
  const words = entries.map(({ charText, pinyinText }) => ({
    charText,
    pinyinText,
  }))
  comparedWords.value = words
  if (!comparisonState(words)?.answer) askComparison(words)
}
