import { tokenizePinyin } from '@/lib/dictionary/pinyin'
import { spokenTones, type Tone } from '@/lib/tones/tones'

/** With the pinyin of the dictionary, whose tones do not change with the neighbors. */
export interface ReadWord {
  text: string
  pinyin: string
}

interface Syllable {
  char: string
  /** As in the dictionary. */
  written: Tone
  tone: Tone
  isFirst: boolean
  isLast: boolean
  /** Of the word, in syllables. */
  length: number
}

const NUMBER = /[零一二三四五六七八九十百千万亿第两]/
/** 一 stays as it is before these. */
const COUNTED = /[零一二三四五六七八九十月号日楼]/

function toSyllables({ text, pinyin }: ReadWord): Syllable[] {
  const chars = text.match(/\p{Script=Han}/gu) ?? []
  const syllables = tokenizePinyin(pinyin)
  const spoken = spokenTones({ charText: text, pinyinText: pinyin })
  return syllables.map((syllable, i) => {
    const written = Number(syllable.at(-1)) as Tone
    return {
      char: chars[i] ?? '',
      written,
      tone: spoken?.[i] ?? written,
      isFirst: i === 0,
      isLast: i === syllables.length - 1,
      length: syllables.length,
    }
  })
}

function toneOfOne(all: Syllable[], i: number): Tone {
  const before = all[i - 1]
  const next = all[i + 1]
  const { tone, isLast, length } = all[i]!
  // a changed one is already as it is spoken, as in 一起
  if (tone !== 1 || !next) return tone
  // 看一看
  if (before && before.char === next.char) return 5
  // 统一, 第一, 十一
  if ((isLast && length > 1) || (before && NUMBER.test(before.char))) return 1
  if (COUNTED.test(next.char)) return 1
  if (next.char === '个' || next.tone === 4) return 2
  return next.tone === 5 ? 1 : 4
}

/** Of a part without a pause, because only neighbors change each other. */
function changeTones(all: Syllable[]) {
  // from the end: what follows is then as it is spoken
  for (let i = all.length - 1; i >= 0; i--) {
    const syllable = all[i]!
    if (syllable.char === '一') syllable.tone = toneOfOne(all, i)
    if (syllable.char === '不' && all[i + 1]?.tone === 4) syllable.tone = 2
  }
  // Of third tones in a row, all but the last change. A long row is spoken in groups of up to
  // three syllables, and never cut within a word.
  let start = 0
  for (let i = 0; i + 1 < all.length; i++) {
    const [here, next] = [all[i]!, all[i + 1]!]
    if (here.isFirst && all[i - 1]?.written !== 3) start = i
    if (here.written !== 3 || next.written !== 3) continue
    if (next.isFirst && i + 1 + next.length - start > 3) start = i + 1
    else if (here.tone === 3) here.tone = 2
  }
}

/** The tones of each word as they are spoken in the sentence. Punctuation separates its parts. */
export function toSentenceTones(words: ReadWord[]): Tone[][] {
  const all = words.map(toSyllables)
  let part: Syllable[] = []
  for (const [i, syllables] of all.entries()) {
    part.push(...syllables)
    if (syllables.length && i < all.length - 1) continue
    changeTones(part)
    part = []
  }
  return all.map((syllables) => syllables.map(({ tone }) => tone))
}
