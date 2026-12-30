// Types to use (Typescript)
type Word = [zh: string, pinyin: string]; // pinyin with tone numbers like "peng2you5"; punctuation: ["。", ""]
export interface Result {
  done: boolean; // the talk is over with this line
  words: Word[]; // the whole line of partner in order
  en: string; // natural English
  hint?: string; // unless done
}
