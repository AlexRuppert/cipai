// Adds the pinyin to a point of grammar from the dictionary, without AI.
import { allEntries } from 'chinese-lexicon'
import { normalizePinyin } from '@/lib/dictionary/pinyin'
import {
  allChinese,
  hasHanzi,
  joinWords,
  readWords,
  type GrammarPoint,
} from '@/lib/grammar/grammar'

const RARE = 30_000
const MAX_LENGTH = 5

/** Words of the dictionary that are better read as several here, because a pattern is about their parts. */
const SPLIT = new Set(
  '这个 那个 哪个 个人 得很 就是 有人 好的 是的 有的 我去 把门 关上 打破 爱上 听懂 写完 感兴趣 一句话 有没有 好不好 太好了 看书 吃饭 喝茶 开车 骑车 开门 上楼 天黑 聊天 对了 给我 一天'.split(
    ' ',
  ),
)
const SPLIT_FORMS = [/^[不最多].+/, /.[了着过]$/, /^.[不得]./, /^没有./]
const KEPT = new Set(
  '不要 不过 不但 不仅 不管 不如 不得不 不错 不用 不同 不久 不论 不必 不比 最近 最后 最初 多少 多么 为了 除了 极了 就是了 算了 来得及 来不及 差不多 对不起 了不起 舍不得 怪不得 受不了 觉得 记得 值得 只不过 通过 经过 难过 接着 跟着 随着 的话'.split(
    ' ',
  ),
)
const isOneWord = (word: string) =>
  dictionary.has(word) &&
  (KEPT.has(word) ||
    (!SPLIT.has(word) && !SPLIT_FORMS.some((form) => form.test(word))))

/** The usual reading in these texts of words that have several. Any other one is written out in the file. */
const USUAL: Record<string, string> = Object.fromEntries(
  '了le5 得de5 着zhe5 过guo5 地de5 的de5 还hai2 都dou1 长chang2 为wei4 只zhi3 种zhong3 行xing2 教jiao1 起来qi3lai5 重zhong4 便宜pian2yi5 不bu4 是shi4 上shang4 下xia4 好hao3 和he2 大da4 要yao4 会hui4 中zhong1 少shao3 几ji3 吧ba5 吗ma5 呢ne5 啊a5 一yi1 没mei2 看kan4 听ting1 说shuo1 给gei3 把ba3 被bei4 比bi3 别bie2 更geng4 离li2 朝chao2 当dang1 差cha4 发fa1 干gan4 空kong1 数shu3 累lei4 谁shei2 那na4 哪na3 这zhe4 个ge4 住zhu4 门men2 钱qian2 出来chu1lai5 记住ji4zhu4 出去chu1qu4 东西dong1xi5 地方di4fang5 告诉gao4su5 时候shi2hou5 才cai2 并bing4 省sheng3 将jiang1 跑pao3 喝he1 远yuan3 见jian4 边bian1 多少duo1shao3 好吃hao3chi1 打da3 骑qi2 车che1 回来hui2lai5 不过bu4guo4 意思yi4si5 想xiang3 难nan2 雨yu3 句ju4 号hao4 王wang2 头tou2 鸟niao3 吓xia4 过来guo4lai5 故事gu4shi5 不是bu4shi4'
    .split(' ')
    .map((item) => {
      const [, word = '', pinyin = ''] = /^(\p{Script=Han}+)(.+)$/u.exec(item)!
      return [word, pinyin]
    }),
)

const plain = (pinyin: string) =>
  normalizePinyin(pinyin.replace(/u:|ü/g, 'v').replace(/\s/g, ''))

const ranks = new Map<string, number>()
const dictionary = new Map<string, Set<string>>()
for (const entry of allEntries) {
  const { simp, pinyinTones, statistics } = entry
  ranks.set(
    simp,
    Math.min(ranks.get(simp) ?? RARE, statistics?.movieWordRank ?? RARE),
  )
  const readings = dictionary.get(simp) ?? new Set()
  if (pinyinTones) readings.add(plain(pinyinTones))
  dictionary.set(simp, readings)
}

/** The fewest words, and of these the most common ones. */
function split(text: string): string[] {
  const chars = [...text]
  const best: { cost: number; words: string[] }[] = [{ cost: 0, words: [] }]
  for (let end = 1; end <= chars.length; end++)
    for (let start = Math.max(0, end - MAX_LENGTH); start < end; start++) {
      const word = chars.slice(start, end).join('')
      const before = best[start]
      const isKnown = isOneWord(word)
      if (!before || (!isKnown && end - start > 1)) continue
      const cost = before.cost + 1 + (ranks.get(word) ?? RARE) / RARE
      if (!best[end] || cost < best[end].cost)
        best[end] = { cost, words: [...before.words, word] }
    }
  return best.at(-1)?.words ?? []
}

/**
 * Completes `marked`. A writer marks sentences as "我||A 比||比 他||B 高||adjective 。" with an empty place
 * for the pinyin, and adds it only for an unusual reading: "得|dei3|得". Everything else is split here.
 */
export function fill(point: GrammarPoint) {
  const problems: string[] = []
  const known = point.marked ?? {}
  const marked = Object.fromEntries(
    allChinese(point).map((zh) => {
      let words = readWords(
        known[zh] ??
          zh
            .replace(/\p{Script=Han}+/gu, (part) => split(part).join(' '))
            .replace(/([^\p{Script=Han}\s])/gu, ' $1 '),
      ).filter(({ text }) => text)
      if (joinWords(words) !== zh) {
        problems.push(`not the same as ${zh}: ${known[zh]}`)
        words = split(zh).map((text) => ({ text, pinyin: '' }))
      }
      const line = words
        .map(({ text, pinyin, part }) => {
          if (!hasHanzi(text)) return text
          const readings = [...(dictionary.get(text) ?? [])]
          const reading =
            pinyin || USUAL[text] || (readings.length === 1 ? readings[0] : '')
          if (!reading)
            problems.push(
              readings.length
                ? `write the pinyin of ${text} in ${zh}: ${readings}`
                : `not a word of the dictionary, split it: ${text} in ${zh}`,
            )
          return [text, reading, part]
            .filter((item) => item !== undefined)
            .join('|')
        })
        .join(' ')
      return [zh, line]
    }),
  )
  return { point: { ...point, marked }, problems }
}
