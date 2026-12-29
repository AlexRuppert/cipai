// Types to use (Typescript)
export interface Result {
  usage: string;        // when and how it is used, max 20 words
  main?: number[];      // only if in missing: numbers of the 2-3 meanings to learn first
  similar?: { charText: string; pinyinToneNumbersText: string; difference: string; }[]; // max 2, difference max 10 words
  example?: { sentence: string; pinyinToneNumbersText: string; translation: string; }; // only if in missing
  measureWord?: string; // only if in missing and it is a noun with a usual one: Hanzi only
}
