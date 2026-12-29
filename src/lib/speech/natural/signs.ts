// Turns words with their pinyin into the signs that the Chinese version of the voice model Kokoro reads.
// They are those of its own tool (github.com/hexgrad/misaki, zh_frontend.py).
import { isHanzi, tokenizePinyin } from '@/lib/dictionary/pinyin'
import { pinyinOfNumber, spellNumbers } from './numbers'
import { toSentenceTones, type ReadWord } from './sentence-tones'

/** From "b ㄅ p ㄆ". */
const pairs = (text: string): Record<string, string> =>
  Object.fromEntries(
    text.matchAll(/(\S+) (\S+)/g).map(([, name, sign]) => [name, sign]),
  )
const INITIALS = pairs(
  'b ㄅ p ㄆ m ㄇ f ㄈ d ㄉ t ㄊ n ㄋ l ㄌ g ㄍ k ㄎ h ㄏ j ㄐ q ㄑ x ㄒ zh ㄓ ch ㄔ sh ㄕ r ㄖ z ㄗ c ㄘ s ㄙ',
)
const FINALS = pairs(
  'a ㄚ o ㄛ e ㄜ ie ㄝ ai ㄞ ei ㄟ ao ㄠ ou ㄡ an ㄢ en ㄣ ang ㄤ eng ㄥ er ㄦ i ㄧ u ㄨ v ㄩ ii ㄭ iii 十 ve 月 ' +
    'ia 压 ian 言 iang 阳 iao 要 in 阴 ing 应 iong 用 iou 又 ong 中 ua 穵 uai 外 uan 万 uang 王 uei 为 uen 文 ' +
    'ueng 瓮 uo 我 van 元 vn 云',
)
/** Pinyin shortens these after an initial. */
const FULL: Record<string, string> = { iu: 'iou', ui: 'uei', un: 'uen' }

/** One syllable without its tone, such as `hang`; null if Kokoro has no signs for it. */
export function toSigns(syllable: string): string | null {
  const plain = syllable.toLowerCase().replaceAll('u:', 'v').replace('ü', 'v')
  const [, initial = '', rest = ''] =
    plain.match(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcs])?(.+)$/) ?? []
  let final = rest
  if (!initial)
    final = rest
      .replace(/^yu/, 'v')
      .replace(/^y(?=i)/, '')
      .replace(/^y/, 'i')
      .replace(/^w(?=u)/, '')
      .replace(/^w/, 'u')
  else if (/^[jqx]/.test(initial)) final = final.replace(/^u/, 'v')
  final = final.replace(/^ue$/, 've')
  if (initial || /^(iu|ui|un)$/.test(final)) final = FULL[final] ?? final
  if (final === 'i' && /^[zcs]$/.test(initial)) final = 'ii'
  if (final === 'i' && /^(zh|ch|sh|r)$/.test(initial)) final = 'iii'
  const sign = FINALS[final]
  return sign ? (INITIALS[initial] ?? '') + sign : null
}

const PAUSES = [
  [/[，、,]/, ', '],
  [/[。.]/, '. '],
  [/[！!]/, '! '],
  [/[？?]/, '? '],
  [/[；;]/, '; '],
  [/[：:]/, ': '],
  [/[…—]/, '… '],
] as const
const pauseOf = (char: string) =>
  PAUSES.find(([marks]) => marks.test(char))?.[1]

/** Splits at punctuation, which some proverbs have inside, and writes numbers in Hanzi. */
function toParts(words: ReadWord[]): ReadWord[] {
  return words.flatMap(({ text, pinyin }, i) => {
    if (!/\p{Script=Han}/u.test(text)) {
      const spelled = spellNumbers(text, words[i + 1]?.text)
      return (spelled.match(/\p{Script=Han}+|[^\p{Script=Han}]+/gu) ?? []).map(
        (part) => ({
          text: part,
          pinyin: [...part].map((char) => pinyinOfNumber(char) ?? '').join(''),
        }),
      )
    }
    const syllables = tokenizePinyin(pinyin)
    return (text.match(/[\p{L}\p{N}]+|[^\p{L}\p{N}]+/gu) ?? []).map((part) => ({
      text: part,
      pinyin: /\p{L}/u.test(part)
        ? syllables.splice(0, [...part].length).join('')
        : '',
    }))
  })
}

/**
 * All words of a text, with the tones as they are spoken together. Null if something in it has no
 * known reading, such as Latin letters.
 */
export function toSpokenSigns(words: ReadWord[]): string | null {
  const parts = toParts(words)
  const tones = toSentenceTones(parts)
  let result = ''
  let isAfterWord = false
  for (const [i, { text, pinyin }] of parts.entries()) {
    if (!/[\p{L}\p{N}]/u.test(text)) {
      const pause = [...text].map(pauseOf).find(Boolean)
      if (!pause || !isAfterWord) continue
      result += pause
      isAfterWord = false
      continue
    }
    const syllables = tokenizePinyin(pinyin)
    if (![...text].every(isHanzi) || syllables.length !== [...text].length)
      return null
    const signs: string[] = []
    for (const [n, syllable] of syllables.entries()) {
      const plain = syllable.slice(0, -1).toLowerCase()
      const last = signs.at(-1)
      if (plain === 'r' && last)
        signs[signs.length - 1] = `${last.slice(0, -1)}R${last.at(-1)}`
      else {
        const written = toSigns(plain === 'r' ? 'er' : plain)
        if (!written) return null
        signs.push(written + tones[i]![n])
      }
    }
    result += (isAfterWord ? '/' : '') + signs.join('')
    isAfterWord = true
  }
  return result.trim() || null
}

/** Of a part, in syllables. The first is short, because the user waits for it. */
const FIRST_LENGTH = 12
const NEXT_LENGTH = 24
/** The model reads about 500 signs at once. */
const MAX_LENGTH = 80

const lengthOf = (signs: string) => signs.match(/\d/g)?.length ?? 0

/** Cuts a long text at its pauses, so that the beginning is heard while the rest is created. */
export function cutSigns(signs: string): string[] {
  const parts: string[] = []
  // without a pause for a long time, it is cut between words
  const clauses = signs.split(/(?<=[,.!?;:…] )/).flatMap((clause) => {
    if (lengthOf(clause) <= MAX_LENGTH) return clause
    const words = clause.split(/(?<=\/)/)
    const cut = ['']
    for (const word of words)
      if (lengthOf(cut.at(-1)! + word) > MAX_LENGTH) cut.push(word)
      else cut[cut.length - 1] += word
    return cut
  })
  for (const clause of clauses) {
    const last = parts.at(-1)
    const limit = parts.length > 1 ? NEXT_LENGTH : FIRST_LENGTH
    if (last !== undefined && lengthOf(last + clause) <= limit)
      parts[parts.length - 1] += clause
    else parts.push(clause)
  }
  return parts.map((part) => part.trim().replace(/\/$/, ''))
}
