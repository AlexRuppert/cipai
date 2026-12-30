import { unique } from 'radashi'
import { MEANING_PARTS } from '@/lib/characters/meaning-parts'
import { isInFonts, isStroke } from '@/lib/characters/parts'
import type { CharacterComponentDto } from '@/server/api/dictionary/characters/characters.schema'
import byHand from './character-parts.json'

/** 艸 is the same part as 艹, which is how it looks in a character. */
const USUAL_FORMS = new Map(
  byHand.forms.split(' ').map(([rare = '', usual = '']) => [rare, usual]),
)
/** Characters that the source takes apart wrongly, or that are one picture, such as 日. */
const PARTS = new Map(Object.entries(byHand.parts))
const NAMES = new Map([
  ...MEANING_PARTS.map(({ char, meaning }) => [char, meaning] as const),
  ...Object.entries(byHand.names),
])

/** They say nothing about a character, like 一 and 丨 in 十. */
const areOnlyStrokes = (parts: string[]) =>
  parts.every((part) => part === '一' || isStroke(part))

/**
 * What to show as the parts of a character. The source has several `options`, of which the second
 * is usually best. Some have parts that no font can show, or end with the traditional form.
 */
export function chooseParts(
  char: string,
  options: string[][],
  traditional: string[] = [],
): string[] {
  const chosen = PARTS.get(char)
  if (chosen !== undefined) return [...chosen]

  const [first, second, ...others] = options.map((parts) =>
    unique(parts.map((part) => USUAL_FORMS.get(part) ?? part)),
  )
  const usable = [second, first, ...others].filter(
    (parts) =>
      parts?.every((part) => part !== char && isInFonts(part)) &&
      !areOnlyStrokes(parts),
  ) as string[][]
  const isOwnForm = (part: string) => traditional.includes(part)
  return (
    usable.find((parts) => !parts.some(isOwnForm)) ??
    usable
      .map((parts) => parts.filter((part) => !isOwnForm(part)))
      .find((parts) => parts.length > 1) ??
    []
  )
}

/** `(bound form) dish; vessel` is just "dish; vessel". */
const withoutLabel = (definition: string) =>
  definition.replace(/^(\([^)]*\) )+/, '')

export interface CharacterReading {
  char: string
  trad?: string | null
  pinyin: string
  definitions: string[]
}

/**
 * Every character with its parts, also those inside its parts, for the table of the same name.
 * `readings` has the usual reading of a character first.
 */
export function buildCharacterParts(
  options: Map<string, string[][]>,
  readings: CharacterReading[],
): CharacterComponentDto.Input.Post[] {
  const byChar = Map.groupBy(readings, ({ char }) => char)
  const parts = new Map(
    [...new Set([...options.keys(), ...PARTS.keys()])].map((char) => [
      char,
      chooseParts(
        char,
        options.get(char) ?? [],
        (byChar.get(char) ?? []).flatMap(({ trad }) =>
          trad && trad !== char ? [trad] : [],
        ),
      ),
    ]),
  )
  const partsInside = (char: string) => {
    const found = new Set<string>()
    const next = [...(parts.get(char) ?? [])]
    for (const part of next) {
      if (found.has(part)) continue
      found.add(part)
      next.push(...(parts.get(part) ?? []))
    }
    found.delete(char)
    return [...found]
  }
  return unique([...parts.keys(), ...[...parts.values()].flat()]).map(
    (char) => {
      const usual = byChar.get(char)?.[0]
      return {
        char,
        pinyin: usual?.pinyin ?? '',
        definition:
          NAMES.get(char) ?? withoutLabel(usual?.definitions[0] ?? ''),
        decomposition: parts.get(char) ?? [],
        allDecompositionItems: partsInside(char),
      }
    },
  )
}
