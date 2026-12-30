declare module 'chinese-lexicon' {
  export function getEntries(query: string): DictionaryEntry[]
  export function search(query: string, limit?: number): DictionaryEntry[]
  export const allEntries: DictionaryEntry[]
  export interface DictionaryEntry {
    simp: string
    trad: string
    definitions: string[]
    pinyin: string // with tone marks, e.g. "nǐ"
    searchablePinyin: string // without tone marks, e.g. "ni"
    pinyinTones: string // tone numbers, e.g. "ni3"
    simpEtymology: Etymology
    statistics: Statistics
    boost: number
    tradEtymology?: any
    usedAsComponentIn: UsedAsComponent
  }

  export interface Etymology {
    notes: string
    definition: string
    components: Component[]
    images: any[] // possibly array of image objects, but empty in example
    pinyin: string // the pinyin of the character itself
  }

  export interface Component {
    type: 'meaning' | 'sound' | 'iconic' | 'simplified' | 'deleted' | 'unknown' // likely only these six
    char: string
    fragment: number[] // indices into the simplified character
    notes: string
    definition: string
    pinyin: string
  }

  export interface Statistics {
    hskLevel: number
    movieWordCount: number
    movieWordCountPercent: number
    movieWordRank: number
    movieWordContexts: number
    movieWordContextsPercent: number
    bookWordCount: number
    bookWordCountPercent: number
    bookWordRank: number
    movieCharCount: number
    movieCharCountPercent: number
    movieCharRank: number
    movieCharContexts: number
    movieCharContextsPercent: number
    bookCharCount: number
    bookCharCountPercent: number
    bookCharRank: number
    topWords: TopWord[]
    pinyinFrequency?: number
  }

  export interface TopWord {
    word: string
    share: number
    trad: string
    gloss: string
  }

  export interface UsedAsComponent {
    simp: {
      sound: string[]
      count: number
    }
    trad: {
      sound: string[]
      count: number
    }
  }
}

declare module 'chinese-lexicon/statistics/index.js' {
  import type { Statistics } from 'chinese-lexicon'

  /** Only what is known about the word. */
  export type WordStatistics = Partial<Statistics>
  /** The pinyin has tone marks. Its frequency is known only for single characters. */
  export function getStatistics(entry: {
    simp: string
    trad: string
    pinyin: string
  }): WordStatistics
}
