import { isNote } from './meaning-text'

/** Words that some speakers use for each other, or that often both fit. AI offers them as wrong anyway. */
const ALIKE = [
  '把 给 将',
  '了 过',
  '和 跟 同 与',
  '被 让 叫 给',
  '但是 可是 不过',
  '虽然 尽管',
  '完 好',
  '就 才',
  '还 再 又',
  '对 给',
  '往 向 朝',
  '吧 吗',
].map((group) => group.split(' '))
/** For words of grammar, whose English says little. */
export const areAlike = (one: string, other: string) =>
  ALIKE.some((group) => group.includes(one) && group.includes(other))

/** "to help", "help (sb)" and "to feel happy", "happy" are the same. */
const glossesOf = (definitions: string[]) =>
  definitions
    .filter((text) => !isNote(text))
    .flatMap((text) =>
      text
        .toLowerCase()
        .replaceAll(/\([^)]*\)/g, '')
        .split(/[;,]/),
    )
    .map((text) =>
      text
        .trim()
        .replace(/^(to (be |feel )?|an? |the )/, '')
        .trim(),
    )
    .filter(Boolean)

/** Whether two words have a meaning in common, so that both may fit where one does. */
export function shareMeaning(one: string[], other: string[]): boolean {
  const glosses = new Set(glossesOf(one))
  return glossesOf(other).some((gloss) => glosses.has(gloss))
}
