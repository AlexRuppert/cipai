import { ReaderApi } from '@/lib/api/reader'
import { onOtherUser } from '@/lib/auth/user-change'
import { explainSentence } from '@/lib/llm/explainSentence'
import type { SentenceExplanation } from '@/lib/reader/sentence-explanation'
import { offerUndo } from '@/lib/offer-undo'
import { createAnswers } from './ai-answers'
import { savedText } from './reader'

/** By sentence and not by text, because nothing else is sent. */
const answers = createAnswers<SentenceExplanation>()
const { known, remember } = answers
/** Paid for, but not saved yet: the text is only on this device, or saving failed. */
const unsaved = new Set<string>()
/** Changes with the user, so that nobody gets the answers of another one. */
let owner = {}

onOtherUser(() => {
  owner = {}
  unsaved.clear()
  answers.forget()
})

export const sentenceState = answers.stateOf

async function save(textId: number, sentence: string) {
  const explanation = known.value.get(sentence)?.answer
  if (!explanation) return
  const asked = owner
  const isDone = await ReaderApi.saveExplanation(textId, sentence, explanation)
  // it may have been explained again meanwhile
  const isSame = known.value.get(sentence)?.answer === explanation
  if (isDone && isSame && asked === owner) unsaved.delete(sentence)
}

/** Call it once a text has an id: saves what was asked before that. */
export async function saveExplanations(textId: number, text: string) {
  for (const sentence of unsaved)
    if (text.includes(sentence)) await save(textId, sentence)
}

/** Call it when a text is opened. */
export async function loadExplanations(textId: number | null, text: string) {
  if (textId === null) return
  const asked = owner
  const before = known.value
  const saved = await ReaderApi.getExplanations(textId)
  if (asked !== owner) return
  const next = new Map(known.value)
  for (const { sentence, explanation } of saved)
    // what changed meanwhile or is not saved yet is newer
    if (next.get(sentence) === before.get(sentence) && !unsaved.has(sentence))
      next.set(sentence, { ...next.get(sentence), answer: explanation })
  known.value = next
  await saveExplanations(textId, text)
}

/** Costs the user tokens, so call it only for a tap. */
export async function explainInText(sentence: string, textId: number | null) {
  if (!(await answers.ask(sentence, () => explainSentence(sentence)))) return
  await keep(sentence, textId)
}

/** Saves it now, or once the text has an id. */
async function keep(sentence: string, textId: number | null) {
  unsaved.add(sentence)
  // the text may have been saved while AI was answering
  const { id, text } = savedText.value
  const target = textId ?? (text.includes(sentence) ? id : null)
  if (target !== null) await save(target, sentence)
}

export async function deleteSentenceExplanation(
  sentence: string,
  textId: number | null,
) {
  const asked = owner
  const before = known.value.get(sentence)?.answer
  const isDone =
    textId === null || (await ReaderApi.saveExplanation(textId, sentence, null))
  if (!isDone || !before || asked !== owner) return
  unsaved.delete(sentence)
  remember(sentence, { answer: null })
  offerUndo('Explanation deleted', () => {
    if (asked !== owner) return
    remember(sentence, { answer: before })
    keep(sentence, textId)
  })
}
