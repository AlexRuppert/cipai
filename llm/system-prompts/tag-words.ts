// Types to use (Typescript)
export interface Result {
  tags: {
    name: string;      // existing tag exactly as in the input, or a new one
    emoji?: string;    // only for a new tag, one emoji
    words: number[];   // n of every word it fits
  }[];                 // [] if nothing fits
}
