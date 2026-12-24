import type { ChosenReadings } from './reading'

export const PINYIN_MODES = ['all', 'unknown', 'none'] as const
export type PinyinMode = (typeof PINYIN_MODES)[number]

/** The text of the reader, as the user left it. */
export interface SavedText {
  text: string
  readings: ChosenReadings
  /** How far the text was scrolled, in pixels. */
  position: number
  pinyin: PinyinMode
}

export const EMPTY_TEXT: SavedText = {
  text: '',
  readings: {},
  position: 0,
  pinyin: 'unknown',
}

/** Whatever was stored, the result is usable. */
export function parseSavedText(stored: string | null): SavedText {
  try {
    const saved: Partial<Record<keyof SavedText, unknown>> | null = JSON.parse(
      stored ?? 'null',
    )
    if (typeof saved?.text !== 'string') return EMPTY_TEXT
    const { text, position } = saved
    const readings = Object.entries(saved.readings ?? {}).filter(
      (entry): entry is [string, number] => typeof entry[1] === 'number',
    )
    return {
      text,
      readings: Object.fromEntries(readings),
      position: typeof position === 'number' ? position : 0,
      pinyin: PINYIN_MODES.find((m) => m === saved.pinyin) ?? EMPTY_TEXT.pinyin,
    }
  } catch {
    return EMPTY_TEXT
  }
}
