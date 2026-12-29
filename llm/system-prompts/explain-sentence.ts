// Types to use (Typescript)
export interface Result {
  translation: string;  // the whole sentence in natural English
  parts: [zh: string, en: string][]; // the whole sentence in order, without punctuation
  grammar?: { point?: string; pattern?: string; at: string[]; explanation: string; }[]; // max 2; pattern only without point; explanation max 20 words
  words?: { word: string; meaning: string; }[]; // rare; word exactly as in the sentence, meaning max 12 words
}
