// Types to use (Typescript)
type Pos = "noun" | "verb" | "adjective" | "adverb" | "pronoun" | "preposition" | "conjunction" | "particle" | "measure word" | "interjection" | "numeral" | "idiom" | "phrase";
interface Entry {
  charText: string;               // simplified Chinese
  pinyinToneNumbersText: string;  // tone numbers 1-5, no spaces between syllables
  definitions: string[];          // 2-3 common spoken English meanings
  pos: Pos;                       // proper nouns→noun, aux verbs→verb
  example?: { sentence: string; pinyinToneNumbersText: string; translation: string; };              // always include an exampleif available; omit if null
  measureWord?: string;           // nouns: common measure; verbs: common verbal measure if exists; else omit
  segments?: Entry[];             // only multi-word phrases; each entry has no segments
}
export interface Result { input: string; entries: Entry[]; }
// Input: string[] → Output: Result[]