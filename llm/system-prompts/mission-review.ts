// Types to use (Typescript)
export interface Result {
  corrections: { said: string; better: string; why: string }[]; // 0-3, the most useful first
  lacking: [zh: string, pinyin: string, meaning: string][]; // 0-5, pinyin with a tone number after EVERY syllable
}
