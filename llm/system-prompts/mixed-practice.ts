// Types to use (Typescript)
type Word = [zh: string, pinyin: string]; // pinyin with tone numbers like "peng2you5"; punctuation: ["。", ""]
export interface Result {
  questions: {
    id: number; // of the asked question
    words?: Word[]; // gap, duel, odd: the whole correct sentence in order
    en?: string; // gap, duel, odd: natural English of that sentence
    clues?: { words: Word[]; en: string }[]; // riddle: exactly 3
    wrong?: Word[]; // gap, riddle: exactly 4
    swap?: { right: string; odd: Word }; // odd: right is one item of words, odd takes its place
  }[];
}
