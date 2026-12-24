import { contentOf, isSameContent, type EntryContent } from './entry-content'

/**
 * Corrections made or noticed since the app was opened, by key of the entry. Lists that
 * were loaded before still have the old contents, which are replaced when shown. Contents
 * that are neither old nor new were loaded later and are left alone.
 */
export type Corrections = ReadonlyMap<
  string,
  { outdated: EntryContent[]; current: EntryContent }
>

interface Entry {
  key: string
  definitions?: string[]
  example?: NonNullable<EntryContent['example']>
  measureWord?: string | null
}

export function addCorrection(
  corrections: Corrections,
  key: string,
  old: EntryContent,
  current: EntryContent,
): Corrections {
  const outdated = [...(corrections.get(key)?.outdated ?? []), old].filter(
    (content) => !isSameContent(content, current),
  )
  return new Map(corrections).set(key, { outdated, current })
}

/** Returns the same object if nothing changes. */
export function correctEntry<T extends Entry>(
  corrections: Corrections,
  entry: T,
): T {
  const known = corrections.get(entry.key)
  if (!known) return entry
  const content = contentOf(entry)
  if (!known.outdated.some((old) => isSameContent(old, content))) return entry
  const { definitions, example, measureWord } = known.current
  return { ...entry, definitions, example: example ?? undefined, measureWord }
}

/** Also corrects the parts of a longer phrase. */
export function correctPhrase<S extends Entry, T extends Entry>(
  corrections: Corrections,
  phrase: T & { segments: S[] },
): T & { segments: S[] } {
  if (corrections.size === 0) return phrase
  const segments = phrase.segments.map((s) => correctEntry(corrections, s))
  return { ...correctEntry(corrections, phrase), segments }
}
