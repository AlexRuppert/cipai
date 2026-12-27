import { statusOf, type ReaderWord } from '../reader/reading'
import type { PinyinMode } from '../reader/saved-text'
import { isBasicWord } from './grammar'

/** Whether a word in practice is shown with its pinyin. */
export function needsPinyin(
  mode: PinyinMode,
  text: string,
  /** Undefined if the dictionary lacks it. */
  entry: Pick<ReaderWord, 'level' | 'isKnown'> | undefined,
  state: 'loading' | 'ready' | 'failed',
): boolean {
  if (mode !== 'unknown') return mode === 'all'
  if (isBasicWord(text)) return false
  // while loading, pinyin would only flash up
  if (!entry) return state !== 'loading'
  return statusOf(entry) !== 'known'
}
