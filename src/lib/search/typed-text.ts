/**
 * Reports what a text field contains, but not the half-typed pinyin of a Chinese keyboard,
 * which is in the field too until the Hanzi are chosen. Safari even empties the field for a
 * moment before it inserts them.
 */
export function createTypedText(report: (text: string) => void) {
  /** The text before the composition that is running. */
  let before: string | null = null

  return {
    input(text: string) {
      if (before === null) report(text)
    },
    compositionStart(text: string) {
      before = text
    },
    /** Also call it when the field loses the focus. */
    compositionEnd(text: string) {
      const isChanged = before !== null && before !== text
      before = null
      if (isChanged) report(text)
    },
  }
}
