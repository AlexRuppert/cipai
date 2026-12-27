/**
 * Classes for the parts of a pattern. They differ from the colors of the tones and from the
 * marks of the reader for words that are not known.
 */
export const GRAMMAR_MARKS = {
  /** A word that is always there, such as 把. */
  fixed: 'rounded-sm bg-primary-500/30 ring-1 ring-primary-400/50',
  /** What fills a slot, such as the object. */
  slot: 'border-b-2 border-surface-400/60',
}
