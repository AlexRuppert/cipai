// Types to use (Typescript)
export interface Result {
  sentences: {
    point: string; // key in points
    en: string; // natural English
    words: [zh: string, pinyin: string, part?: string][]; // the whole sentence in order; pinyin with tone numbers like "peng2you5"; punctuation: ["。", ""]
    gap?: { word: string; wrong: [zh: string, pinyin: string][] }; // word: a Chinese part of the sentence; wrong: exactly 5
  }[];
}
