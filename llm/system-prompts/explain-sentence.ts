// Types to use (Typescript)
export interface Result {
  translation: string;  // the whole sentence in natural English
  grammar?: { pattern: string; explanation: string; }[]; // max 2; pattern like "把 + object + verb", explanation max 20 words
  words?: { word: string; meaning: string; }[]; // max 3; word exactly as in the sentence, meaning max 10 words
}
