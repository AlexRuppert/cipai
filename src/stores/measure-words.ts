import { KEPT_ANSWERS } from '@/lib/measure-words/round'
import { MEASURE_WORDS } from '@/lib/measure-words/measure-words'
import { createProgress } from '@/lib/training/progress'
import { addAnswer, parseItems } from '@/lib/training/rounds'

const items = new Set(MEASURE_WORDS.map(({ text }) => text))

/** The answers for each measure word. They are also in the account. */
export const measureWordProgress = createProgress(
  'cipai.measure-words.v1',
  'measure-words',
  (stored) => parseItems(stored, items),
)

export const saveMeasureWordAnswer = (text: string, isRight: boolean) =>
  measureWordProgress.save(
    addAnswer(measureWordProgress.training, text, isRight, KEPT_ANSWERS),
  )
