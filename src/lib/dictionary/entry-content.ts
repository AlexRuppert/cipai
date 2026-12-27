import { unique } from 'radashi'
import {
  convertPinyinToToneMarks,
  normalizePinyin,
  tokenizePinyin,
} from './pinyin'

/** What a correction may change. Hanzi and pinyin identify an entry, so they stay. */
export interface EntryContent {
  definitions: string[]
  example: { charText: string; pinyinText: string; translation: string } | null
  measureWord: string | null
}
export type Field = keyof EntryContent
/** The given fields replace the old ones. */
export type Correction = Partial<EntryContent>

export const FIELDS = ['definitions', 'measureWord', 'example'] as const

/** For every entry that users or AI write. */
export const LIMITS = {
  hanzi: 500,
  segments: 100,
  definitions: 30,
  definition: 500,
  measureWord: 50,
  sentence: 500,
  pinyin: 3000,
  translation: 1000,
}

const cleanText = (text: string) =>
  text.replaceAll('\0', '').replaceAll(/\s+/g, ' ').trim()

/** In the form it is stored in, so that equal contents can be compared. */
export function cleanCorrection(changes: Correction): Correction {
  const { definitions, example, measureWord } = changes
  const cleaned: Correction = {}
  if (definitions) {
    cleaned.definitions = unique(definitions.map(cleanText).filter(Boolean))
  }
  if (measureWord !== undefined) {
    cleaned.measureWord = cleanText(measureWord ?? '') || null
  }
  if (example !== undefined) {
    const charText = cleanText(example?.charText ?? '')
    const pinyin = cleanText(example?.pinyinText ?? '')
    const translation = cleanText(example?.translation ?? '')
    cleaned.example =
      charText || pinyin || translation
        ? {
            charText,
            pinyinText: pinyin && normalizePinyin(pinyin),
            translation,
          }
        : null
  }
  return cleaned
}

export function contentOf(entry: {
  definitions?: string[]
  example?: EntryContent['example']
  measureWord?: string | null
}): EntryContent {
  const { definitions = [], example = null, measureWord = null } = entry
  return cleanCorrection({ definitions, example, measureWord }) as EntryContent
}

/** Why a cleaned correction cannot be saved, in words for the user. */
export function findProblem(changes: Correction): string | null {
  const { definitions, example, measureWord } = changes
  if (definitions) {
    if (!definitions.length) return 'An entry needs at least one meaning.'
    if (definitions.length > LIMITS.definitions)
      return `At most ${LIMITS.definitions} meanings are possible.`
    if (definitions.some(({ length }) => length > LIMITS.definition))
      return `A meaning can have at most ${LIMITS.definition} characters.`
  }
  if (measureWord && measureWord.length > LIMITS.measureWord)
    return `The measure word can have at most ${LIMITS.measureWord} characters.`
  if (example) {
    const { charText, pinyinText, translation } = example
    if (!charText || !translation || !tokenizePinyin(pinyinText).length)
      return 'An example needs a sentence, its pinyin and a translation.'
    if (
      charText.length > LIMITS.sentence ||
      pinyinText.length > LIMITS.pinyin ||
      translation.length > LIMITS.translation
    )
      return 'The example is too long.'
  }
  return null
}

/** For cleaned contents. */
export const isSameField = (a: Correction, b: Correction, field: Field) =>
  JSON.stringify(a[field]) === JSON.stringify(b[field])

export const isSameContent = (a: EntryContent, b: EntryContent) =>
  FIELDS.every((field) => isSameField(a, b, field))

const pick = (content: EntryContent, fields: Field[]): Correction =>
  Object.fromEntries(fields.map((field) => [field, content[field]]))

/** Only what differs, so that two people can correct different fields. */
export const findChanges = (from: EntryContent, to: EntryContent): Correction =>
  pick(
    to,
    FIELDS.filter((field) => !isSameField(from, to, field)),
  )

/**
 * Takes over what somebody else changed meanwhile. Where both changed the same field to
 * something different, mine stays and the field is returned in `conflicts`.
 */
export function mergeContents(
  base: EntryContent,
  mine: EntryContent,
  theirs: EntryContent,
): { merged: EntryContent; conflicts: Field[] } {
  const changed = FIELDS.filter((field) => !isSameField(base, mine, field))
  return {
    merged: { ...theirs, ...pick(mine, changed) },
    conflicts: changed.filter(
      (field) =>
        !isSameField(base, theirs, field) && !isSameField(mine, theirs, field),
    ),
  }
}

/** "ni3hao3" as "nǐ hǎo", unless that could not be read back. */
export function toEditablePinyin(pinyinText: string): string {
  const marked = tokenizePinyin(pinyinText)
    .map((syllable) => convertPinyinToToneMarks(syllable) ?? syllable)
    .join(' ')
  return marked && normalizePinyin(marked) === pinyinText ? marked : pinyinText
}
