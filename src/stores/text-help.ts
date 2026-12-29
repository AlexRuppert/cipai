import { ReaderApi } from '@/lib/api/reader'
import { onOtherUser } from '@/lib/auth/user-change'
import { errorText } from '@/lib/error-text'
import { explainSentence } from '@/lib/llm/explainSentence'
import { prepareRequest } from '@/lib/llm/parseTextHelp'
import { askTextHelp } from '@/lib/llm/prepareText'
import { offerUndo } from '@/lib/offer-undo'
import { cutText } from '@/lib/reader/reading'
import type { SentenceExplanation } from '@/lib/reader/sentence-explanation'
import {
  BLOCKS_AT_ONCE,
  keyWordsPerBlock,
  mergeHelp,
  toBlocks,
  type HelpBlock,
  type TextHelp,
} from '@/lib/reader/text-help'
import { writableRaw } from '@/lib/svelte.svelte'
import { parallel } from 'radashi'
import { createAnswers, type AiStatus } from './ai-answers'
import { llmApiKey } from './app'
import { savedText } from './reader'

/** By sentence and not by text, because a single sentence is explained without the rest. */
const answers = createAnswers<SentenceExplanation>()
const { known, remember } = answers
/** Paid for, but not saved yet: the text is only on this device, or saving failed. */
const unsaved = new Set<string>()

export interface TextHelpState extends AiStatus {
  help?: TextHelp | null
  /** Whether it is known what the server has, so that nothing is paid for twice. */
  isLoaded?: boolean
  isUnsaved?: boolean
  /** How many of the requests are answered. */
  progress?: { done: number; total: number }
}
/** By the text. */
const texts = writableRaw<ReadonlyMap<string, TextHelpState>>(new Map())

/** Changes with the user, so that nobody gets the answers of another one. */
let owner = {}

onOtherUser(() => {
  owner = {}
  unsaved.clear()
  answers.forget()
  texts.value = new Map()
})

export const sentenceState = answers.stateOf
export const textHelpState = (text: string) => texts.value.get(text)

/** What AI said about the sentences of a text. */
export const explanationsIn = (text: string) =>
  new Map(
    [...known.value].flatMap(([sentence, { answer }]) =>
      answer && text.includes(sentence) ? [[sentence, answer] as const] : [],
    ),
  )

function rememberText(text: string, news: TextHelpState) {
  texts.value = new Map(texts.value).set(text, {
    ...texts.value.get(text),
    ...news,
  })
}

/** Saves what is not saved yet, once the text has an id. */
export async function saveHelp(textId: number, text: string) {
  const asked = owner
  const explanations = [...unsaved].flatMap((sentence) => {
    const explanation = known.value.get(sentence)?.answer
    return explanation && text.includes(sentence)
      ? [{ sentence, explanation }]
      : []
  })
  const state = texts.value.get(text)
  const help = (state?.isUnsaved && state.help) || undefined
  if (!help && !explanations.length) return
  const isDone = await ReaderApi.addHelp(textId, { help, explanations })
  if (!isDone || asked !== owner) return
  // it may have been explained again meanwhile
  for (const { sentence, explanation } of explanations)
    if (known.value.get(sentence)?.answer === explanation)
      unsaved.delete(sentence)
  if (help && texts.value.get(text)?.help === help)
    rememberText(text, { isUnsaved: false })
}

/** Call it when a text is opened. */
export async function loadHelp(textId: number | null, text: string) {
  if (textId === null) return rememberText(text, { isLoaded: true })
  const asked = owner
  const before = known.value
  const helpBefore = texts.value.get(text)?.help
  const saved = await ReaderApi.getHelp(textId)
  if (asked !== owner || !saved) return
  const next = new Map(known.value)
  for (const { sentence, explanation } of saved.explanations)
    // what changed meanwhile or is not saved yet is newer
    if (next.get(sentence) === before.get(sentence) && !unsaved.has(sentence))
      next.set(sentence, { ...next.get(sentence), answer: explanation })
  known.value = next
  const now = texts.value.get(text)
  const isNewer = now?.isUnsaved || now?.help !== helpBefore
  rememberText(text, {
    isLoaded: true,
    ...(!isNewer && { help: saved.help }),
  })
  await saveHelp(textId, text)
}

/** The id of a text that may have been saved while AI was answering. */
function currentId(textId: number | null, isSame: (text: string) => boolean) {
  const { id, text } = savedText.value
  return textId ?? (isSame(cutText(text)) ? id : null)
}

/**
 * Asks for help with these sentences of a text, a long one in several requests. What arrives is shown
 * and saved at once. Costs the user tokens, so call it only for a tap.
 */
export async function prepareText(
  text: string,
  textId: number | null,
  sentences: string[],
  words: { new: string[]; learning: string[] },
) {
  if (texts.value.get(text)?.isLoading || !sentences.length) return
  if (!llmApiKey.value) return rememberText(text, { needsKey: true })
  const asked = owner
  const blocks = toBlocks(sentences)
  const keyWords = keyWordsPerBlock(sentences, blocks.length)
  const failures: unknown[] = []
  let done = 0
  const total = blocks.length
  rememberText(text, {
    isLoading: true,
    needsKey: false,
    error: undefined,
    progress: { done, total },
  })
  await parallel(BLOCKS_AT_ONCE, blocks, async (block) => {
    try {
      const answer = await askTextHelp(prepareRequest(block, words, keyWords))
      if (asked !== owner) return
      takeBlock(text, answer)
      const id = currentId(textId, (current) => current === text)
      if (id !== null) await saveHelp(id, text)
    } catch (error) {
      failures.push(error)
    }
    done++
    if (asked === owner) rememberText(text, { progress: { done, total } })
  })
  if (asked !== owner) return
  const reason = errorText(failures[0])
  rememberText(text, {
    isLoading: false,
    progress: undefined,
    error: !failures.length
      ? undefined
      : total > 1
        ? `${failures.length} of ${total} parts failed. ${reason}`
        : reason,
  })
}

function takeBlock(text: string, { help, explanations }: HelpBlock) {
  const next = new Map(known.value)
  for (const { sentence, explanation } of explanations) {
    next.set(sentence, { answer: explanation })
    unsaved.add(sentence)
  }
  known.value = next
  rememberText(text, {
    help: mergeHelp(texts.value.get(text)?.help, help),
    isUnsaved: true,
  })
}

/** Costs the user tokens, so call it only for a tap. */
export async function explainInText(sentence: string, textId: number | null) {
  const before = known.value.get(sentence)?.answer
  // only the help for a whole text has these
  const { readings, simple, note } = before ?? {}
  const ask = async () => ({
    ...(readings && { readings }),
    ...(simple && { simple }),
    ...(note && { note }),
    ...(await explainSentence(sentence)),
  })
  if (!(await answers.ask(sentence, ask))) return
  await keep(sentence, textId)
}

/** Saves it now, or once the text has an id. */
async function keep(sentence: string, textId: number | null) {
  unsaved.add(sentence)
  const id = currentId(textId, (text) => text.includes(sentence))
  if (id !== null) await saveHelp(id, sentence)
}

export async function deleteSentenceExplanation(
  sentence: string,
  textId: number | null,
) {
  const asked = owner
  const before = known.value.get(sentence)?.answer
  const isDone =
    textId === null || (await ReaderApi.deleteExplanation(textId, sentence))
  if (!isDone || !before || asked !== owner) return
  unsaved.delete(sentence)
  remember(sentence, { answer: null })
  offerUndo('Explanation deleted', () => {
    if (asked !== owner) return
    remember(sentence, { answer: before })
    keep(sentence, textId)
  })
}
