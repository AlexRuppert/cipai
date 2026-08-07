import type { DictionaryEntry } from 'chinese-lexicon'
import { getKey, type BaseDictionaryEntry } from './dictionary'
interface CharacterComponent {
  type: 'meaning' | 'sound' | 'iconic' | 'simplified' | 'deleted' | 'unknown' // likely only these six
  char: string
  notes: string
  definition: string
  pinyin: string
}
export interface CharacterViewOptions {
  showPinyin?: boolean
  showToneMarks?: boolean
  showColor?: boolean
  pinyinPosition?: 'bottom' | 'right'
}

export interface Character extends BaseDictionaryEntry {
  char: string
  trad: string
  pinyinToneNumbers: string
  components: CharacterComponent[]
  hsk: number
  rank: number
}
export interface CharacterDisplayOptions {
  showPinyin: boolean
  showToneMarks: boolean
  colorizeCharacters: boolean
  colorTonesClasses: {
    1: string
    2: string
    3: string
    4: string
    5: string
  }
}

function getCharacterKey(char: string, pinyin: string): string {
  return getKey(char, pinyin)
}

export function createCharacter(entry: DictionaryEntry): Character {
  return {
    key: getCharacterKey(entry.simp, entry.pinyinTones),
    type: 'character',
    char: entry.simp,
    trad: entry.trad,
    pinyinToneNumbers: entry.pinyinTones,
    hsk: entry.statistics.hskLevel,
    rank: entry.statistics.movieCharRank,
    components: entry.simpEtymology.components.map((c) => ({
      type: c.type,
      char: c.char,
      notes: c.notes,
      definition: c.definition,
      pinyin: c.pinyin,
    })),
    definitions: entry.definitions,
  }
}
