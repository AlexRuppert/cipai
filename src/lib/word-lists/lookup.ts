import { cluster } from 'radashi'
import { spellingsOf } from '@/lib/reader/split-text'
import type { ListWord } from './word-lists'

/** Words for one request: the answer about more of them could be cut off. */
export const WORDS_PER_REQUEST = 5

const withoutPunctuation = (text: string) =>
  text.normalize('NFKC').replaceAll(/[\p{P}\p{S}\s]+/gu, '')

/**
 * What AI said about each word. Entries for something else that it made up are dropped, and
 * so is a second one with the same reading.
 */
export function chooseEntries<T extends ListWord>(
  texts: string[],
  entries: T[],
): { text: string; entries: T[] }[] {
  return texts.map((text) => {
    const spellings = new Set(spellingsOf(withoutPunctuation(text)))
    const fitting = entries.filter(
      ({ charText, pinyinText }) =>
        pinyinText && spellings.has(withoutPunctuation(charText)),
    )
    return {
      text,
      entries: [
        ...new Map(fitting.map((entry) => [entry.pinyinText, entry])).values(),
      ],
    }
  })
}

/** What AI said about some words, before it is saved. */
export interface Answer<W, T> {
  words: W[]
  entries: T[]
}

interface Steps<W, T> {
  ask: (texts: string[]) => Promise<T[]>
  /** Gets the words with their entries, if there are any. Returns whether it worked. */
  save: (found: { word: W; entries: T[] }[]) => Promise<boolean>
  onProgress: (words: number, missed: number) => void
  /** Whether not to ask any more. An answer that is there is still saved. */
  isStopping: () => boolean
  /** Whether even that would be wrong, because someone else has signed in. */
  isGone: () => boolean
}

/**
 * Asks about all words, group by group. Returns the answer that could not be saved, if there
 * is one: give it to the next call, so that it is not paid for twice.
 */
export async function lookUpAll<
  W extends { charText: string },
  T extends ListWord,
>(
  words: W[],
  unsaved: Answer<W, T> | undefined,
  steps: Steps<W, T>,
): Promise<Answer<W, T> | undefined> {
  const save = async ({ words, entries }: Answer<W, T>) => {
    const texts = words.map(({ charText }) => charText)
    const found = chooseEntries(texts, entries).flatMap(({ entries }, index) =>
      entries.length ? [{ word: words[index]!, entries }] : [],
    )
    if (found.length && !(await steps.save(found))) return false
    if (!steps.isGone())
      steps.onProgress(words.length, words.length - found.length)
    return true
  }

  if (unsaved && !(await save(unsaved))) return unsaved
  const paid = new Set(unsaved?.words.map(({ charText }) => charText))
  const left = words.filter((word) => !paid.has(word.charText))
  for (const group of cluster(left, WORDS_PER_REQUEST)) {
    if (steps.isStopping() || steps.isGone()) return
    const entries = await steps.ask(group.map(({ charText }) => charText))
    if (steps.isGone()) return
    const answer = { words: group, entries }
    if (!(await save(answer))) return answer
  }
}
