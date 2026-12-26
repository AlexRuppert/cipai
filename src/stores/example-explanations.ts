import { LocalDictionaryApi } from '@/lib/api/dictionary'
import { explainSentence } from '@/lib/llm/explainSentence'
import type { SentenceExplanation } from '@/lib/reader/sentence-explanation'
import { writableRaw } from '@/lib/svelte.svelte'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import { llmApiKey } from './app'

interface Known {
  /** Null once it was deleted. */
  explanation?: SentenceExplanation | null
  isLoading?: boolean
  /** Asked without a key. */
  needsKey?: boolean
  error?: string
}
type Phrase = Pick<
  PhraseDto.Output.Get,
  'key' | 'example' | 'exampleExplanation'
>

/** Asked for since the app was opened, by entry and example, which can be corrected. */
const known = writableRaw<ReadonlyMap<string, Known>>(new Map())

const sentenceOf = ({ example }: Phrase) => example?.charText ?? ''
const idOf = (phrase: Phrase) => `${phrase.key} ${sentenceOf(phrase)}`

function remember(id: string, news: Known) {
  const explanation = known.value.get(id)?.explanation
  known.value = new Map(known.value).set(id, { explanation, ...news })
}

/** With what was saved before, unless that is about an earlier example. */
export function exampleState(phrase: Phrase): Known {
  const state = known.value.get(idOf(phrase))
  const saved = phrase.exampleExplanation
  return {
    ...state,
    explanation:
      state?.explanation !== undefined
        ? state.explanation
        : saved?.sentence === sentenceOf(phrase)
          ? saved
          : null,
  }
}

/** Costs the user tokens, so call it only for a tap. */
export async function explainExample(phrase: Phrase) {
  const id = idOf(phrase)
  const sentence = sentenceOf(phrase)
  if (known.value.get(id)?.isLoading) return
  if (!llmApiKey.value) return remember(id, { needsKey: true })
  remember(id, { isLoading: true })
  try {
    const explanation = await explainSentence(sentence)
    remember(id, { explanation })
    await LocalDictionaryApi.saveExampleExplanation(
      phrase.key,
      sentence,
      explanation,
    )
  } catch (error) {
    remember(id, {
      error: error instanceof Error ? error.message : 'Unknown error',
    })
  }
}

export async function deleteExampleExplanation(phrase: Phrase) {
  const result = await LocalDictionaryApi.saveExampleExplanation(
    phrase.key,
    sentenceOf(phrase),
    null,
  )
  if (result !== 'failed') remember(idOf(phrase), { explanation: null })
}
