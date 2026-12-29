export interface Help {
  words: Word[];
  names?: [name: string, who: string][]; // people, and places that need it; who: max 6 words
  sentences: Sentence[]; // all of the text in order, none left out
}
interface Word {
  word: string; // as in the text, one dictionary word
  key?: true; // the text cannot be understood without it
  here?: string; // max 5 words
  literal?: string; // max 5 words
  frame?: string; // ZH pattern + EN meaning, max 8 words
  versus?: [word: string, difference: string]; // difference: max 15 words
}
interface Sentence {
  zh: string; // copied exactly, with the mark it ends with
  parts: [zh: string, en: string][]; // the whole sentence in order, without punctuation
  translation: string; // the whole sentence in natural English
  grammar?: { point?: string; pattern?: string; at: string[]; explanation: string; }[]; // max 2; pattern only without point; explanation max 15 words
  words?: [word: string, meaning: string][]; // max 3; exactly as in the sentence, meaning max 8 words
  note?: string; // max 20 words
  simple?: string; // ZH
  readings?: [word: string, pinyin: string][];
}
