import { ReaderApi } from '@/lib/api/reader'
import { onOtherUser } from '@/lib/auth/user-change'
import { entryOf } from '@/lib/grammar/catalogue'
import {
  writtenTextRequest,
  type WrittenText,
} from '@/lib/llm/parseWrittenText'
import { askText } from '@/lib/llm/writeText'
import { MAX_SAVED_TEXTS } from '@/lib/reader/saved-text'
import { MIN_KNOWN_WORDS, type TextWishes } from '@/lib/reader/text-wishes'
import { writableRaw } from '@/lib/svelte.svelte'
import { toaster } from '@/components/Toaster.svelte'
import { llmApiKey } from './app'

export interface SavedWrittenText extends WrittenText {
  id: number
}

interface Writing {
  /** For the text of the day, also when it is saved again. */
  isDaily?: boolean
  isBusy?: boolean
  /** Asked without a key. */
  needsKey?: boolean
  error?: string
  /** It is paid for but could not be saved. */
  unsaved?: WrittenText
}

/** The text that AI writes; one at a time. */
export const writing = writableRaw<Writing>({})
/** Goes up with each text that was saved, so that the list can load it. */
export const writtenCount = writableRaw<number>(0)
/** Changes with the user, so that nobody gets the text of another one. */
let owner = {}

onOtherUser(() => {
  owner = {}
  writing.value = {}
})

export const NO_ROOM = `You have ${MAX_SAVED_TEXTS} texts. Delete some to make room.`

/** Costs the user tokens, so call it only for a tap. Undefined if there is no text. */
export async function writeText(
  wishes: TextWishes,
  {
    topic = '',
    points = [],
    isDaily = false,
  }: {
    topic?: string
    /** Ids of grammar points that it should use. */
    points?: string[]
    isDaily?: boolean
  } = {},
): Promise<SavedWrittenText | undefined> {
  // a text that was not saved must not be lost
  if (writing.value.isBusy || writing.value.unsaved) return undefined
  if (!llmApiKey.value) {
    writing.value = { isDaily, needsKey: true }
    return undefined
  }
  const asked = owner
  writing.value = { isDaily, isBusy: true }
  try {
    const { learning, newWords, source, tagIds } = wishes
    const material = await ReaderApi.getMaterial({
      learning,
      source,
      tagIds,
      withNewWords: newWords > 0,
      isDaily,
    })
    if (asked !== owner) return undefined
    if (!material) throw new Error('Your words could not be loaded.')
    if (!material.hasRoom) throw new Error(NO_ROOM)
    if (material.knownWords < MIN_KNOWN_WORDS)
      throw new Error(
        `This works once you know ${MIN_KNOWN_WORDS} words. You know ${material.knownWords} now.`,
      )
    if (learning && source !== 'shaky' && !isDaily && !material.learning.length)
      throw new Error('No word that you are learning fits. Choose others.')
    const text = await askText(
      writtenTextRequest(wishes, material, {
        topic,
        points: points.flatMap((id) => entryOf(id) ?? []),
      }),
    )
    if (asked !== owner) return undefined
    return await save(text, isDaily)
  } catch (error) {
    if (asked === owner)
      writing.value = {
        isDaily,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    return undefined
  }
}

/** Tries again to save what is paid for already. */
export async function saveWrittenAgain() {
  const { unsaved, isBusy, isDaily = false } = writing.value
  if (!unsaved || isBusy) return undefined
  return save(unsaved, isDaily)
}

async function save(
  text: WrittenText,
  isDaily: boolean,
): Promise<SavedWrittenText | undefined> {
  const asked = owner
  writing.value = { isDaily, isBusy: true, unsaved: text }
  const id = await ReaderApi.addText({ ...text, origin: 'ai', isDaily }).catch(
    () => 'failed' as const,
  )
  if (asked !== owner) return undefined
  if (typeof id !== 'number') {
    writing.value = {
      isDaily,
      unsaved: text,
      error: id === 'full' ? NO_ROOM : 'The text could not be saved.',
    }
    return undefined
  }
  writing.value = {}
  writtenCount.value++
  return { ...text, id }
}

/** Gives up a text that could not be saved, or forgets why there is none. */
export function dismissWriting() {
  if (!writing.value.isBusy) writing.value = {}
}

/** For a user who went on to something else meanwhile. */
export function announceWriting(text: SavedWrittenText | undefined) {
  const { error } = writing.value
  if (text)
    toaster.success({
      title: 'Your text is ready',
      description: 'It is with your texts in the reader.',
    })
  else if (error) toaster.error({ title: 'No text', description: error })
}
