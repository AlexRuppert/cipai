import {
  addCorrection,
  correctEntry,
  correctPhrase,
  type Corrections,
} from '@/lib/dictionary/corrections'
import type { EntryContent } from '@/lib/dictionary/entry-content'
import { writable } from '@/lib/svelte.svelte'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'

const corrections = writable<Corrections>(new Map())

/** The entry whose correction form is open; App.svelte shows the form. */
export const entryToCorrect = writable<PhraseDto.Output.GetNoSegments | null>(
  null,
)

export function rememberCorrection(
  key: string,
  old: EntryContent,
  current: EntryContent,
) {
  corrections.value = addCorrection(corrections.value, key, old, current)
}

/** Use these wherever contents of an entry are shown, so that corrections appear at once. */
export const withCorrections = (phrase: PhraseDto.Output.Get) =>
  correctPhrase(corrections.value, phrase)
export const withCorrection = <T extends Parameters<typeof correctEntry>[1]>(
  entry: T,
): T => correctEntry(corrections.value, entry)
