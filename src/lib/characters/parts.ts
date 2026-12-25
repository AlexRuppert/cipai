/** The strokes that the dictionary lists as parts of simple characters, such as 丿 in 人. */
const STROKES = new Set('丿乀丶亅乛丨㇆㇉乁𠃋𠃊')

interface Decomposed {
  decompositionTree?: { children: { char: string }[] }
}

/** Two real parts make a picture. Of a simple shape such as 人, AI would only invent something. */
export const canHaveAid = ({ decompositionTree }: Decomposed) =>
  (decompositionTree?.children ?? []).filter(({ char }) => !STROKES.has(char))
    .length >= 2

/** `"speech" radical in Chinese characters (Kangxi radical 149)` is just "speech". */
export const describePart = (definition: string) =>
  definition
    .replace(/\s*\(Kangxi radical.*$/, '')
    .replace(/\s*radical in Chinese characters.*$/, '')
    .replaceAll('"', '')
    .trim()
