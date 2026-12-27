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

/** What only refers to something else. */
const NO_MEANING = /^(cl:|also pr|see |surname |variant of |old variant |abbr)/

/** "to help", "help (sb)" and "to feel happy", "happy" are the same. */
const glossesOf = (definitions: string[]) =>
  definitions
    .flatMap((text) =>
      text
        .toLowerCase()
        .replaceAll(/\([^)]*\)/g, '')
        .split(/[;,]/),
    )
    .map((text) => text.trim())
    .filter((text) => !NO_MEANING.test(text))
    .map((text) => text.replace(/^(to (be |feel )?|an? |the )/, '').trim())
    .filter(Boolean)

/** Whether two words have a meaning in common, so that both may fit where one does. */
export function shareMeaning(one: string[], other: string[]): boolean {
  const glosses = new Set(glossesOf(one))
  return glossesOf(other).some((gloss) => glosses.has(gloss))
}
