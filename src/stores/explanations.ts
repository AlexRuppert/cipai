import { LocalDictionaryApi } from '@/lib/api/dictionary'
import type { Explanation } from '@/lib/dictionary/explanation'
import { contentOf, type EntryContent } from '@/lib/dictionary/entry-content'
import { explainWord } from '@/lib/llm/explainWord'
import { offerUndo } from '@/lib/offer-undo'
import { writableRaw } from '@/lib/svelte.svelte'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import { createAnswers } from './ai-answers'
import { rememberCorrection } from './corrections'

/** By key of the entry. */
const answers = createAnswers<Explanation>()
/** Of entries that AI has completed, which can change where they come from. */
const sources = writableRaw<ReadonlyMap<string, string>>(new Map())

const rememberSource = (key: string, source: string) =>
  (sources.value = new Map(sources.value).set(key, source))

export const explanationState = (key: string) => answers.stateOf(key)

/** Use this wherever an entry is shown, so that what AI added appears at once. */
export function withExplanation<
  T extends { key: string; source: string; explanation?: Explanation | null },
>(phrase: T): T {
  const answer = answers.stateOf(phrase.key)?.answer
  const source = sources.value.get(phrase.key)
  if (answer === undefined && !source) return phrase
  return {
    ...phrase,
    source: source ?? phrase.source,
    ...(answer !== undefined && { explanation: answer }),
  }
}

/** Costs the user tokens, so call it only for a tap. */
export async function explain(phrase: PhraseDto.Output.Get) {
  const { key } = phrase
  let additions: Omit<
    Awaited<ReturnType<typeof explainWord>>,
    'explanation'
  > = {}
  const explanation = await answers.ask(key, async () => {
    const { explanation, ...others } = await explainWord(phrase)
    additions = others
    return explanation
  })
  if (!explanation) return
  const before = contentOf(phrase)
  const result = await LocalDictionaryApi.saveExplanation(
    key,
    explanation,
    additions,
  )
  // an answer of AI search has contents of its own, even if the dictionary has the word
  const isEntry = result.status === 'saved' && phrase.id > 0
  if (isEntry) rememberSource(key, result.phrase.source)
  rememberCorrection(
    key,
    before,
    isEntry ? contentOf(result.phrase) : contentOf({ ...before, ...additions }),
  )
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
  rememberSource(key, phrase.source)
  rememberCorrection(
    key,
    contentOf({ ...phrase, example: null }),
    contentOf(phrase),
  )
}

export async function deleteExplanation(key: string, before: Explanation) {
  if (!(await change(key, null))) return
  offerUndo('Explanation deleted', () => change(key, before))
}

async function change(key: string, answer: Explanation | null) {
  const { status } = await LocalDictionaryApi.saveExplanation(key, answer)
  if (status === 'failed') return false
  answers.remember(key, { answer })
  return true
}
