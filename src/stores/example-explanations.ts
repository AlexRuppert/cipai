import { LocalDictionaryApi } from '@/lib/api/dictionary'
import { explainSentence } from '@/lib/llm/explainSentence'
import { offerUndo } from '@/lib/offer-undo'
import type { SentenceExplanation } from '@/lib/reader/sentence-explanation'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import { createAnswers } from './ai-answers'

type Phrase = Pick<
  PhraseDto.Output.Get,
  'key' | 'example' | 'exampleExplanation'
>

/** By entry and example, which can be corrected. */
const answers = createAnswers<SentenceExplanation>()

const sentenceOf = ({ example }: Phrase) => example?.charText ?? ''
const idOf = (phrase: Phrase) => `${phrase.key} ${sentenceOf(phrase)}`

/** With what was saved before, unless that is about an earlier example. */
export function exampleState(phrase: Phrase) {
  const state = answers.stateOf(idOf(phrase))
  const saved = phrase.exampleExplanation
  return {
    ...state,
    answer:
      state?.answer !== undefined
        ? state.answer
        : saved?.sentence === sentenceOf(phrase)
          ? saved
          : null,
  }
}

const save = (phrase: Phrase, explanation: SentenceExplanation | null) =>
  LocalDictionaryApi.saveExampleExplanation(
    phrase.key,
    sentenceOf(phrase),
    explanation,
  )

/** Costs the user tokens, so call it only for a tap. */
export async function explainExample(phrase: Phrase) {
  const explanation = await answers.ask(idOf(phrase), () =>
    explainSentence(sentenceOf(phrase)),
  )
  if (explanation) await save(phrase, explanation)
}

export async function deleteExampleExplanation(phrase: Phrase) {
  const before = exampleState(phrase).answer
  if (!before || (await save(phrase, null)) === 'failed') return
  answers.remember(idOf(phrase), { answer: null })
  offerUndo('Explanation deleted', async () => {
    if ((await save(phrase, before)) !== 'failed')
      answers.remember(idOf(phrase), { answer: before })
  })
}
