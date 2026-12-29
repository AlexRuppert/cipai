/**
 * The small marks above words, in the order of the legend. They differ in shape and color, and
 * from the colors behind the words, which say how well a word is known.
 */
export const READER_MARKS = {
  reading: {
    label: 'known with another reading',
    class: 'rounded-full bg-violet-300',
  },
  meaning: { label: 'special meaning', class: 'rotate-45 bg-pink-300' },
  learning: { label: 'grammar in learning', class: 'bg-primary-300' },
  new: { label: 'new grammar', class: 'border border-primary-300' },
}
export type ReaderMark = keyof typeof READER_MARKS
