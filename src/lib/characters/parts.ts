import { shuffle } from '../training/certainty'

/** The strokes that the dictionary lists as parts of simple characters, such as 丿 in 人. */
const STROKES = new Set('丿乀丶亅乛丨㇆㇉乁𠃋𠃊')
export const isStroke = (part: string) => STROKES.has(part)
/** Rarer ones are missing in the fonts of some devices. */
const IN_FONTS = /^[\u2e80-\u2fd5\u3400-\u9fff]$/
export const isInFonts = (char: string) => IN_FONTS.test(char)
/** Seen in many characters, so that they are believable in any. */
const COMMON_PARTS = [...'口木亻氵讠女日心土扌月又力']

const WRONG_PARTS = 3
/** With more, finding them is work and says little about the character. */
const MAX_PARTS = 3

interface Decomposed {
  decompositionTree?: { children: { char: string }[] }
}

/** The parts that have a shape of their own. */
export const realParts = (parts: string[]) =>
  parts.filter((part) => !isStroke(part) && isInFonts(part))

/** Two real parts make a picture. Of a simple shape such as 人, AI would only invent something. */
export const canHaveAid = ({ decompositionTree }: Decomposed) =>
  (decompositionTree?.children ?? []).filter(({ char }) => !isStroke(char))
    .length >= 2

/** Whether a few real parts are all of the character, so that it can be put together. */
export const isWhole = (parts: string[]) =>
  parts.length >= 2 &&
  parts.length <= MAX_PARTS &&
  realParts(parts).length === parts.length

/**
 * Parts that do not belong to a character. `own` is everything in it, also the parts of its
 * parts: 木 would not be wrong for 想. Those of characters that look alike come first.
 */
export function chooseWrongParts(
  own: string[],
  alike: string[],
  random: () => number = Math.random,
): string[] {
  const candidates = [
    ...shuffle(realParts(alike), random),
    ...shuffle(COMMON_PARTS, random),
  ]
  return [...new Set(candidates)]
    .filter((part) => !own.includes(part))
    .slice(0, WRONG_PARTS)
}

/** `"speech" radical in Chinese characters (Kangxi radical 149)` is just "speech". */
export const describePart = (definition: string) =>
  definition
    .replace(
      /\s*\b(radical|component)( in Chinese characters|(?=\s*\(Kangxi)).*$/,
      '',
    )
    .replace(/\s*\(Kangxi radical.*$/, '')
    .replaceAll(/"|\[[^\]]*\]/g, '')
    .trim()
