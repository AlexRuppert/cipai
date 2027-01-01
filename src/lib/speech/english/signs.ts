// Turns the English of the dictionary into the signs that the voice model Kokoro reads: those of its own tool
// (github.com/hexgrad/misaki, EN_PHONES.md).

import { withNumberWords } from './numbers'

/** The signs of a word, or undefined. A verb that sounds different comes after a `|`. */
export type EnglishWords = (word: string) => string | undefined

/** Spoken without stress inside of a sentence. */
const SMALL = new Map(
  Object.entries({
    a: 'ɐ',
    an: 'ən',
    the: 'ðə',
    to: 'tə',
    of: 'ʌv',
    and: 'ænd',
    for: 'fɔɹ',
  }),
)
/** What dictionaries shorten. */
const FULL = new Map(
  Object.entries({
    sth: 'something',
    sb: 'somebody',
    etc: 'and so on',
    esp: 'especially',
    vs: 'versus',
  }),
)

const capitalized = (word: string) =>
  word.charAt(0).toUpperCase() + word.slice(1)

const withS = (signs: string) =>
  signs + (/[szʃʒʧʤ]$/.test(signs) ? 'ᵻz' : /[ptkfθ]$/.test(signs) ? 's' : 'z')
const withEd = (signs: string) =>
  signs + (/[td]$/.test(signs) ? 'ᵻd' : /[pkfθsʃʧ]$/.test(signs) ? 't' : 'd')
const withIng = (signs: string) => `${signs}ɪŋ`
const withEr = (signs: string) => `${signs}əɹ`
const withEst = (signs: string) => `${signs}ᵻst`

/** An ending, what may stand there without it, and how it sounds. */
const ENDINGS: [RegExp, string[], (signs: string) => string][] = [
  [/ies$/, ['y'], withS],
  [/es$/, ['e', ''], withS],
  [/'?s$/, [''], withS],
  [/ied$/, ['y'], withEd],
  [/ed$/, ['e', ''], withEd],
  // stopped
  [/(.)ed$/, [''], withEd],
  [/ing$/, ['', 'e'], withIng],
  [/(.)ing$/, [''], withIng],
  [/ier$/, ['y'], withEr],
  [/er$/, ['', 'e'], withEr],
  [/iest$/, ['y'], withEst],
  [/est$/, ['', 'e'], withEst],
]

function spellWord(word: string, isVerb: boolean, words: EnglishWords) {
  const lower = word.toLowerCase()
  const small = SMALL.get(lower)
  if (small) return small
  const find = (text: string) => {
    const [signs, verb] = words(text)?.split('|') ?? []
    return (isVerb && verb) || signs
  }
  const known = find(word) ?? find(lower) ?? find(capitalized(lower))
  if (known) return known
  for (const [ending, stems, spoken] of ENDINGS) {
    if (!ending.test(lower)) continue
    for (const stem of stems) {
      const signs =
        find(
          // a name, such as Lanlan's, keeps its capital
          (word === lower ? lower : capitalized(lower)).replace(ending, stem),
        ) ?? find(lower.replace(ending, stem))
      if (signs) return spoken(signs)
    }
  }
  return undefined
}

/** Without what is in brackets, which explains more than it translates. */
export const withoutBrackets = (text: string) =>
  text
    .replaceAll(/\([^)]*\)/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .replaceAll(/ (?=[,.;!?])/g, '')
    .trim()

/** Null if something in the text cannot be said, such as pinyin or Hanzi. */
export function spellEnglish(text: string, words: EnglishWords): string | null {
  let result = ''
  let isVerb = false
  const parts = withNumberWords(withoutBrackets(text)).match(
    /[\p{L}\p{M}'’]+|[,.;:!?]|[^\s\p{L}\p{M}'’,.;:!?]+/gu,
  )
  for (const part of parts ?? []) {
    if (/^[,.;:!?]$/.test(part)) {
      if (result) result += part
      continue
    }
    // between words that are said one after the other
    if (/^[-/–—"“”…]+$/.test(part)) continue
    const said = part.replaceAll('’', "'")
    for (const word of (FULL.get(said.toLowerCase()) ?? said).split(' ')) {
      const signs = spellWord(word, isVerb, words)
      if (!signs) return null
      result += (result ? ' ' : '') + signs
      isVerb = word.toLowerCase() === 'to'
    }
  }
  return result || null
}
