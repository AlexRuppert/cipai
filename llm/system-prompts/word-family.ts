// Types to use (Typescript)
export interface Result {
  meaning: string; // the core meaning that runs through the words, max 10 words
  words: { charText: string; pinyinToneNumbersText: string; literal: string; }[]; // 2-4, literal: the parts put together, max 5 words
}
