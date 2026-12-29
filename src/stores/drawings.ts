import { LocalDictionaryApi } from '@/lib/api/dictionary'
import { onOtherUser } from '@/lib/auth/user-change'
import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
import type { Stroke } from '@/lib/drawing/strokes'
import { toImage } from '@/lib/drawing/to-image'
import { readDrawing } from '@/lib/llm/readDrawing'
import { createAnswers } from './ai-answers'

export interface DrawnCharacter {
  char: string
  /** With tone marks. Empty if the dictionary does not have the character. */
  pinyin: string
}

/** By drawing, so that the same one is never paid for twice. Forgotten when the app is closed. */
const answers = createAnswers<DrawnCharacter[]>()

onOtherUser(answers.forget)

export const drawingKey = (strokes: readonly Stroke[]) =>
  strokes.map((s) => s.map(({ x, y }) => `${x},${y}`).join(' ')).join('|')

export const drawingState = (key: string) => answers.stateOf(key)

async function withPinyin(chars: string[]): Promise<DrawnCharacter[]> {
  if (!chars.length) return []
  // without it the characters can still be chosen
  const found = await LocalDictionaryApi.getCharactersPinyin(chars).catch(
    () => [],
  )
  return chars.map((char) => ({
    char,
    pinyin:
      convertPinyinToToneMarks(
        found.find((item) => item.char === char)?.pinyin ?? '',
      ) ?? '',
  }))
}

/** Costs the user tokens, so call it only for a tap. */
export const askDrawing = (strokes: readonly Stroke[]) =>
  answers.ask(drawingKey(strokes), async () =>
    withPinyin(await readDrawing(toImage(strokes))),
  )
