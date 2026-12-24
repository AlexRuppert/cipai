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

/** 两个人 is 两 + 个 + 人, although 个人 is a word too. */
const isCutMeasureWord = (word: FoundWord, before: string | undefined) =>
  word.charText.length > 1 &&
  word.charText.startsWith('个') &&
  AFTER_NUMBER.test(before ?? '')

/** The usual reading of these words is wrong next to certain others. */
const READINGS: {
  charText: string
  pinyinText: string
  after?: RegExp
  before?: RegExp
}[] = [
  {
    charText: '得',
    pinyinText: 'dei3',
    after: /[我你您他她它们咱谁家就也都又总还]$/,
  },
  { charText: '长', pinyinText: 'chang2', after: /[很太更最多真好挺么不常]$/ },
  { charText: '还', pinyinText: 'huan2', before: /^[了清掉钱书债]/ },
  { charText: '行', pinyinText: 'hang2', after: new RegExp(`[${NUMBER}]$`) },
  { charText: '只', pinyinText: 'zhi1', after: AFTER_NUMBER },
  { charText: '了', pinyinText: 'liao3', after: /[不得]$/ },
  { charText: '地', pinyinText: 'di4', after: /[在这那扫拖的块片]$/ },
  { charText: '干', pinyinText: 'gan1', after: /[很太更晒擦]$/ },
  { charText: '种', pinyinText: 'zhong4', before: /^[花树菜地田了]/ },
]

function sortReadings(
  words: FoundWord[],
  before: string | undefined,
  after: string | undefined,
): FoundWord[] {
  const rule = READINGS.find(
    (reading) =>
      reading.charText === words[0]?.charText &&
      (!reading.after || reading.after.test(before ?? '')) &&
      (!reading.before || reading.before.test(after ?? '')),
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
        const penalty = isCutMeasureWord(usual, atoms[from - 1]) ? 8 : 0
        offer(to, rarity(usual) + COST_PER_WORD + penalty, words)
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

function toTokens(pieces: Piece[]): TextToken[] {
  const tokens: TextToken[] = []
  for (let index = 0; index < pieces.length; index++) {
    const { text, words } = pieces[index]!
    const length = nameLength(pieces, index)
    if (length) {
      const parts = pieces.slice(index, index + length)
      tokens.push({
        text: parts.map((part) => part.text).join(''),
        pinyinText: parts.map((p) => p.words?.[0]?.pinyinText).join(''),
      })
      index += length - 1
    } else if (words) {
      const readings = sortReadings(
        words,
        pieces[index - 1]?.text,
        pieces[index + 1]?.text,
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
