import { ReaderApi } from '@/lib/api/reader'
import { onOtherUser } from '@/lib/auth/user-change'
import { explainSentence } from '@/lib/llm/explainSentence'
import type { SentenceExplanation } from '@/lib/reader/sentence-explanation'
import { writableRaw } from '@/lib/svelte.svelte'
import { llmApiKey } from './app'
import { savedText } from './reader'

interface Known {
  /** Null once it was deleted. */
  explanation?: SentenceExplanation | null
  isLoading?: boolean
  /** Asked without a key. */
  needsKey?: boolean
  error?: string
}

/**
 * By sentence and not by text, because nothing else is sent. Kept here so that an answer is
 * not lost when the text is left.
 */
const known = writableRaw<ReadonlyMap<string, Known>>(new Map())
/** Paid for, but not saved yet: the text is only on this device, or saving failed. */
const unsaved = new Set<string>()
/** Changes with the user, so that nobody gets the answers of another one. */
let owner = {}

onOtherUser(() => {
  owner = {}
  unsaved.clear()
  known.value = new Map()
})

export const sentenceState = (sentence: string) => known.value.get(sentence)

function remember(sentence: string, news: Known) {
  const explanation = known.value.get(sentence)?.explanation
  known.value = new Map(known.value).set(sentence, { explanation, ...news })
}

async function save(textId: number, sentence: string) {
  const explanation = known.value.get(sentence)?.explanation
  if (!explanation) return
  const asked = owner
  const isDone = await ReaderApi.saveExplanation(textId, sentence, explanation)
  // it may have been explained again meanwhile
  const isSame = known.value.get(sentence)?.explanation === explanation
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
      next.set(sentence, { ...next.get(sentence), explanation })
  known.value = next
  await saveExplanations(textId, text)
}

/** Costs the user tokens, so call it only for a tap. */
export async function explainInText(sentence: string, textId: number | null) {
  if (known.value.get(sentence)?.isLoading) return
  if (!llmApiKey.value) return remember(sentence, { needsKey: true })
  const asked = owner
  remember(sentence, { isLoading: true })
  try {
    const explanation = await explainSentence(sentence)
    if (asked !== owner) return
    remember(sentence, { explanation })
    unsaved.add(sentence)
  } catch (error) {
    if (asked === owner)
      remember(sentence, {
        error: error instanceof Error ? error.message : 'Unknown error',
      })
    return
  }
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
  const isDone =
    textId === null || (await ReaderApi.saveExplanation(textId, sentence, null))
  if (!isDone || asked !== owner) return
  unsaved.delete(sentence)
  remember(sentence, { explanation: null })
}
