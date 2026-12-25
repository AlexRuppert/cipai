// Types to use (Typescript)
export interface Result {
  difference: string;   // what decides between them, one line, max 12 words
  words: {
    charText: string;   // as in the input
    use: string;        // when to choose it over the others, max 20 words
    example?: { sentence: string; pinyinToneNumbersText: string; translation: string; };
  }[];                  // every input word, same order
}
