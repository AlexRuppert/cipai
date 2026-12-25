/** From lenient to strict; the user chooses one, as only real voices show what is fair. */
export const Strictnesses = [
  'veryLenient',
  'lenient',
  'normal',
  'strict',
  'veryStrict',
] as const
export type Strictness = (typeof Strictnesses)[number]

interface Margins {
  /** How much worse than the best tones the expected ones may fit and still be right. */
  right: number
  /** The same for a neutral ending, which is never judged as strictly. */
  rightNeutral: number
  /** From here on it is wrong. Between this and `right`, nobody can tell. */
  wrong: number
}

/** In semitones. `bun run tones:check` shows what they do to real words. */
export const MARGINS: Record<Strictness, Margins> = {
  veryLenient: { right: 1.1, rightNeutral: 1.5, wrong: 1.8 },
  lenient: { right: 0.8, rightNeutral: 1.2, wrong: 1.4 },
  normal: { right: 0.5, rightNeutral: 0.9, wrong: 1 },
  strict: { right: 0.3, rightNeutral: 0.6, wrong: 0.7 },
  veryStrict: { right: 0.15, rightNeutral: 0.4, wrong: 0.45 },
}
