import { SIMPLIFIED } from './traditional'

/** An entry of the dictionary with the characters that were found. */
export interface FoundWord {
  id: number
  charText: string
  pinyinText: string
  /** 1 for the most frequent word. */
  rank: number
}

/** A piece of the text. All of them joined are the text again. */
export interface TextToken {
  text: string
  /** The word with all its readings, the likely one first. Missing for anything else. */
  wordIds?: number[]
  /** Set for Hanzi that are not a word: how they are read, or empty if that is unknown. */
  pinyinText?: string
}

/** A place where a word may be, from one atom up to another, in simplified characters. */
interface Candidate {
  from: number
  to: number
  spellings: string[]
}

/** Longer entries are proverbs, which are split into their words. */
const MAX_WORD_LENGTH = 8
const MAX_SPELLINGS = 6

// Costs are the logarithm of the rarity, so the sum of a sentence stands for how likely it
// is. The extra cost for each word prefers few long words, such as 你好; 7 cut about 80 real
// sentences best.
const COST_PER_WORD = 7
const UNRANKED = 300_000
const COST_OF_UNKNOWN = 30
/** So that T恤 stays one word. */
const COST_OF_LETTERS = 10

// one Hanzi, a dot as in 哈利·波特, a word or number in other characters, or the rest
const ATOMS =
  /\p{Script=Han}|·|(?:(?!\p{Script=Han})[\p{L}\p{N}])+|(?:(?!·)[^\p{L}\p{N}])+/gu
const HANZI = /\p{Script=Han}/u
const LETTERS = /[\p{L}\p{N}·]/u

/** Everything that may be written for these atoms; more only for traditional characters. */
function spell(atoms: string[]): string[] {
  let spellings = ['']
  for (const atom of atoms) {
    const forms = SIMPLIFIED.get(atom) ?? [atom.toUpperCase()]
    spellings = spellings
      .flatMap((start) => forms.map((form) => start + form))
      .slice(0, MAX_SPELLINGS)
  }
  return spellings
}

/** How the dictionary may write a single word, which can be a traditional one. */
export const spellingsOf = (word: string): string[] => [
  ...new Set([word, ...spell(word.match(ATOMS) ?? [])]),
]

/** Cuts the text into its smallest parts and finds all places where a word may be. */
export function findCandidates(text: string) {
  const atoms = text.match(ATOMS) ?? []
  const candidates: Candidate[] = []
  for (let from = 0; from < atoms.length; from++) {
    let hasHanzi = false
    for (let to = from + 1; to <= from + MAX_WORD_LENGTH; to++) {
      const last = atoms[to - 1]
      if (last === undefined || !LETTERS.test(last)) break
      hasHanzi ||= HANZI.test(last)
      if (!hasHanzi) continue
      candidates.push({ from, to, spellings: spell(atoms.slice(from, to)) })
    }
  }
  return { atoms, candidates }
}

const NUMBER = '一二两三四五六七八九十百千万几每半0-9０-９'
const AFTER_NUMBER = new RegExp(`[${NUMBER}这那哪]$`)

const rarity = (word: FoundWord) =>
  Math.log2(Math.min(Math.max(word.rank, 1), UNRANKED))

/** What stands before and after a word. Without a pattern, it does not matter. */
interface Context {
  after?: RegExp
  before?: RegExp
}
/** Enough to tell 还我的钱 from 还我去. */
const CONTEXT_LENGTH = 4

const fits = ({ after, before }: Context, textBefore: string, rest: string) =>
  (!after || after.test(textBefore)) && (!before || before.test(rest))

/** More than any word costs that is not cut. */
const COST_OF_CUT = 12
/** Words that in these places are two: 到了 as one word means "in the end". */
const TWO_WORDS = new Map<string, Context>([
  ['到了', {}],
  ['都会', {}],
  ['多重', {}],
  ['来得', {}],
  ['过得', {}],
  ['难得', { before: /^很/ }],
  ['穿着', { after: /(?<!的)$/ }],
  ['才能', { after: /(?<![的有种])$/ }],
  // 背着他 is "behind his back"
  ['背着', { before: /^(?![我你您他她人别大老妈爸])/ }],
  ['的话', { after: /[我你您他她们]$/ }],
  ['再说', { before: /^[一两几]/ }],
  ['文书', { after: /[中英日法德俄外]$/ }],
  // otherwise a name of Paris
  ['花都', { before: /^[开很谢]/ }],
])

/** Also 个人 in 两个人, as in all words with 个 after a number. */
function isTwoWords(word: string, textBefore: string, rest: string) {
  const context = TWO_WORDS.get(word)
  return context
    ? fits(context, textBefore, rest)
    : /^个./.test(word) && AFTER_NUMBER.test(textBefore)
}

/** The usual reading of these words is wrong next to certain others. The first that fits counts. */
const READINGS: (Context & { charText: string; pinyinText: string })[] = [
  {
    charText: '得',
    pinyinText: 'dei3',
    // no verb before it
    after: /(^|[，。！？；我你您他她它们咱谁家就也都又总还])$/,
  },
  { charText: '长', pinyinText: 'chang2', after: /[很太更最多真好挺么不常]$/ },
  {
    charText: '还',
    pinyinText: 'huan2',
    before:
      /^(了(?!解)|清(?!楚|醒|洁)|掉|([我你您他她]们?)?的?[钱书债车]|[我你您他她]们?[一两几])/,
  },
  { charText: '行', pinyinText: 'hang2', after: new RegExp(`[${NUMBER}]$`) },
  { charText: '只', pinyinText: 'zhi1', after: AFTER_NUMBER },
  { charText: '长', pinyinText: 'zhang3', before: /^[高大胖出得满]/ },
  { charText: '重', pinyinText: 'chong2', before: /^[写做读建]/ },
  // 跑得了 is "can run", but 获得了 is "got"
  {
    charText: '了',
    pinyinText: 'liao3',
    after: /(不|(?<![获取赢夺觉懂记认晓舍值])得)$/,
  },
  {
    charText: '儿',
    pinyinText: 'r5',
    after: /(?<![我你您他她大二三])\p{Script=Han}$/u,
  },
  { charText: '花儿', pinyinText: 'hua1r5' },
  { charText: '倒', pinyinText: 'dao3', after: /[刮摔推撞跌]$/ },
  {
    charText: '为',
    pinyinText: 'wei2',
    after: /选(?!择)\p{Script=Han}{1,2}$/u,
  },
  { charText: '相', pinyinText: 'xiang4', after: /[张个]$/ },
  { charText: '地', pinyinText: 'di4', after: /[在这那扫拖的块片把]$/ },
  {
    charText: '干',
    pinyinText: 'gan1',
    after: /([很太更晒擦]|(衣服|头发|毛巾)(还|都|也|已经|快|没)*)$/,
  },
  { charText: '干', pinyinText: 'gan1', before: /^干?净/ },
  { charText: '种', pinyinText: 'zhong4', before: /^[花树菜地田了]/ },
  {
    charText: '过',
    pinyinText: 'guo4',
    before: /^(年|节|马路|生日|春节|周末|上)/,
  },
  // after a verb, not in 没过几天 or 时间过得很快
  {
    charText: '过',
    pinyinText: 'guo5',
    after:
      /(?<![不没再就要会也都才又先快刚能可别以该在好天年节月日间子活人我你您他她们家妈爸儿么样]|一起)(?<=\p{Script=Han})$/u,
  },
  { charText: '空', pinyinText: 'kong4', after: /([没有抽得]|有个)$/ },
  {
    charText: '应',
    pinyinText: 'ying4',
    before: /^([我你您他她邀]|大家|朋友|观众|读者)/,
  },
  { charText: '背', pinyinText: 'bei1', before: /^(着|起|包|书包|孩子)/ },
  { charText: '着', pinyinText: 'zhao2', after: /[不得]$/ },
  { charText: '假', pinyinText: 'jia4', after: /[请放天周月年个了]$/ },
  { charText: '觉', pinyinText: 'jiao4', after: /[睡一个时了好]$/ },
  { charText: '漂', pinyinText: 'piao4', before: /^漂?亮/ },
]

function sortReadings(
  words: FoundWord[],
  textBefore: string,
  rest: string,
): FoundWord[] {
  const rule = READINGS.find(
    (reading) =>
      reading.charText === words[0]?.charText &&
      fits(reading, textBefore, rest),
  )
  return words.toSorted(
    (a, b) =>
      Number(b.pinyinText === rule?.pinyinText) -
        Number(a.pinyinText === rule?.pinyinText) || a.rank - b.rank,
  )
}

/** Family names that are hardly used as a word of their own. */
const SURNAMES = new Set(
  '王李张刘陈杨赵吴徐孙朱胡郭罗宋郑谢韩唐冯董程曹袁邓傅沈彭吕苏卢蒋蔡贾丁魏薛潘杜戴汪姜范姚谭廖邹陆郝孔崔康邱秦孟尹黎赖龚周萧',
)
const FIRST_IN_NAMES = '小大天子文'

type Piece = { text: string; words?: FoundWord[] }

const isRareCharacter = ({ words }: Piece, rank: number) =>
  words?.[0]?.charText.length === 1 && words.every((word) => word.rank > rank)

/** How many pieces from here on look like the name of a person, such as 李 小 明. */
function nameLength(pieces: Piece[], index: number): number {
  const [surname, first, second] = pieces.slice(index, index + 3)
  const before = pieces[index - 1]?.text ?? ''
  if (!surname?.words || !SURNAMES.has(surname.words[0]!.charText)) return 0
  if (AFTER_NUMBER.test(before)) return 0 // 一张
  if (!first?.words) return 0
  const isFirst =
    FIRST_IN_NAMES.includes(first.words[0]!.charText) ||
    isRareCharacter(first, 400)
  if (isFirst && second && isRareCharacter(second, 700)) return 3
  return isRareCharacter(first, 400) ? 2 : 0
}

/**
 * Cuts the text into words. `found` has the entries for the spellings of the candidates.
 * Of all ways to cut a sentence it takes the one with the most frequent words.
 */
export function splitText(
  { atoms, candidates }: ReturnType<typeof findCandidates>,
  found: ReadonlyMap<string, FoundWord[]>,
): TextToken[] {
  const best = Array.from({ length: atoms.length + 1 }, () => ({
    cost: Infinity,
    from: 0,
    words: undefined as FoundWord[] | undefined,
  }))
  best[0]!.cost = 0
  let next = 0
  for (let from = 0; from < atoms.length; from++) {
    const { cost } = best[from]!
    const offer = (to: number, extra: number, words?: FoundWord[]) => {
      if (cost + extra < best[to]!.cost)
        best[to] = { cost: cost + extra, from, words }
    }
    const atom = atoms[from]!
    offer(
      from + 1,
      HANZI.test(atom)
        ? COST_OF_UNKNOWN
        : LETTERS.test(atom)
          ? COST_OF_LETTERS
          : 0,
    )
    for (; candidates[next]?.from === from; next++) {
      const { to, spellings } = candidates[next]!
      for (const spelling of spellings) {
        const words = found.get(spelling)
        if (!words?.length) continue
        const usual = words.reduce((a, b) => (a.rank <= b.rank ? a : b))
        const isCut = isTwoWords(
          usual.charText,
          atoms.slice(Math.max(0, from - CONTEXT_LENGTH), from).join(''),
          atoms.slice(to, to + CONTEXT_LENGTH).join(''),
        )
        offer(
          to,
          rarity(usual) + COST_PER_WORD + (isCut ? COST_OF_CUT : 0),
          words,
        )
      }
    }
  }

  const pieces: Piece[] = []
  for (let to = atoms.length; to > 0; to = best[to]!.from) {
    const { from, words } = best[to]!
    pieces.unshift({ text: atoms.slice(from, to).join(''), words })
  }
  return toTokens(pieces)
}

const joined = (pieces: Piece[]) => pieces.map(({ text }) => text).join('')

function toTokens(pieces: Piece[]): TextToken[] {
  const tokens: TextToken[] = []
  for (let index = 0; index < pieces.length; index++) {
    const { text, words } = pieces[index]!
    const length = nameLength(pieces, index)
    if (length) {
      const parts = pieces.slice(index, index + length)
      tokens.push({
        text: joined(parts),
        pinyinText: parts.map((p) => p.words?.[0]?.pinyinText).join(''),
      })
      index += length - 1
    } else if (words) {
      const readings = sortReadings(
        words,
        joined(pieces.slice(Math.max(0, index - CONTEXT_LENGTH), index)),
        joined(pieces.slice(index + 1, index + 1 + CONTEXT_LENGTH)),
      )
      tokens.push({ text, wordIds: readings.map(({ id }) => id) })
    } else {
      // neighbors that are no words stay together
      const pinyinText = HANZI.test(text) ? '' : undefined
      const last = tokens.at(-1)
      if (last && !last.wordIds && last.pinyinText === pinyinText) {
        last.text += text
      } else
        tokens.push(pinyinText === undefined ? { text } : { text, pinyinText })
    }
  }
  return tokens
}
