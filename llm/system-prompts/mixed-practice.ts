// Types to use (Typescript)
type Word = [zh: string, pinyin: string]; // pinyin with tone numbers like "peng2you5"; punctuation: ["。", ""]
type Sentence = { words: Word[]; en: string }; // the whole correct sentence in order, with natural English
type Question = { id: number } & ( // of the asked question; its fields depend on kind
  | (Sentence & { wrong: Word[] }) // gap: exactly 5 wrong
  | Sentence // duel, listen
  | (Sentence & { swap: { right: string; odd: Word } }) // odd: right is one item of words, odd takes its place
  | { clues: Sentence[]; wrong: Word[] } // riddle: exactly 3 clues, 5 wrong
  | (Sentence & { replies: Sentence[] }) // reply: exactly 3 replies, the first one fits
);
export interface Result {
  questions: Question[]; // all but the mystery
  mystery?: {
    ask: Sentence;
    answer: string;
    proof: string; // plain ZH text of one item of story
    story: Sentence[]; // one item for each sentence, one of them with word
  };
}
