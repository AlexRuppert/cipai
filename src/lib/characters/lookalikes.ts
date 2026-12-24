/** Simple shapes, whose parts do not show how alike they are. */
const ALIKE = [
  '己已巳',
  '未末',
  '土士工',
  '人入八',
  '日曰目白',
  '天夫无大',
  '大太犬',
  '千干于',
  '牛午',
  '贝见',
  '刀力九',
  '买卖',
  '我找',
  '木本术',
  '处外',
  '休体',
  '第弟',
  '字学',
  '老考',
  '王玉主',
  '田由甲申电',
  '鸟乌',
  '几儿',
  '万方',
  '今令',
  '师帅',
  '拔拨',
  '兔免',
  '左右在',
  '小少',
  '手毛',
  '问间同',
  '开井',
  '车东',
  '西四',
  '爪瓜',
  '史吏更',
  '住往',
  '折拆',
  '侯候',
  '坐座',
]

const MAX_LOOKALIKES = 6
/** A part that more characters share, such as 氵, does not make them look alike. */
const MAX_SHARED_BY = 50

/**
 * For each character those that are easy to mix up with it, the most alike first. The rarer
 * the parts that two characters share, the more alike they are: 情 and 请 share 青. With the
 * same likeness, the order of `pool` decides. A character without any is left out.
 */
export function findLookalikes(
  chars: string[],
  pool: string[],
  partsOf: ReadonlyMap<string, string[]>,
): Map<string, string[]> {
  const inPool = new Set(pool)
  const withPart = new Map<string, string[]>()
  // 青 looks like 请 as much as 情 does
  const allParts = (char: string) => [...(partsOf.get(char) ?? []), char]
  // only the parts that matter, as the pool is large
  for (const part of chars.flatMap(allParts)) withPart.set(part, [])
  for (const char of inPool)
    for (const part of allParts(char)) withPart.get(part)?.push(char)

  const found = new Map<string, string[]>()
  for (const char of chars) {
    const likeness = new Map<string, number>()
    const add = (other: string, amount: number) => {
      if (other !== char)
        likeness.set(other, (likeness.get(other) ?? 0) + amount)
    }
    for (const group of ALIKE)
      if (group.includes(char))
        for (const other of group) if (inPool.has(other)) add(other, 1)
    for (const part of allParts(char)) {
      const users = withPart.get(part) ?? []
      if (users.length <= MAX_SHARED_BY)
        for (const other of users) add(other, 1 / users.length)
    }
    const best = [...likeness]
      .toSorted(([, a], [, b]) => b - a)
      .slice(0, MAX_LOOKALIKES)
      .map(([other]) => other)
    if (best.length) found.set(char, best)
  }
  return found
}
