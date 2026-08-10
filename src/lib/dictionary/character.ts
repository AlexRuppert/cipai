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
