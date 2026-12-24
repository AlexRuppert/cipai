export interface CharacterViewOptions {
  showPinyin?: boolean
  showToneMarks?: boolean
  showColor?: boolean
  pinyinPosition?: 'bottom' | 'right'
  /** For running text, where the usual size would push the characters apart. */
  isPinyinSmall?: boolean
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
