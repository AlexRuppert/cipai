import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
import { PINYIN_MODES, type PinyinMode } from '@/lib/reader/saved-text'
import { writable } from '@/lib/svelte.svelte'
import { getContext, setContext } from 'svelte'

const STORAGE_KEY = 'cipai.practice-display.v1'

/** How Chinese is shown in mixed practice and grammar practice, on this device. */
interface PracticeDisplay {
  pinyin: PinyinMode
  /** Colors the characters by tone. */
  tones: boolean
}

export const practiceDisplay = writable<PracticeDisplay>(read())

function read(): PracticeDisplay {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    return {
      pinyin: PINYIN_MODES.find((mode) => mode === saved?.pinyin) ?? 'all',
      tones: saved?.tones !== false,
    }
  } catch {
    return { pinyin: 'all', tones: true }
  }
}

export function updatePracticeDisplay(changes: Partial<PracticeDisplay>) {
  practiceDisplay.value = { ...practiceDisplay.value, ...changes }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(practiceDisplay.value))
  } catch (error) {
    console.warn('The display of the practice could not be saved', error)
  }
}

const CONTEXT = Symbol('words of a practice')

/** Makes all `GrammarWord`s of a screen follow `practiceDisplay`. */
export const followPracticeDisplay = (words: () => GrammarWords) =>
  setContext(CONTEXT, words)

/** The words of the practice around a component; undefined on other screens. */
export const getPracticeWords = () =>
  getContext<(() => GrammarWords) | undefined>(CONTEXT)
