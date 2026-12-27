// Types to use (Typescript)
type Word = [zh: string, pinyin: string]; // pinyin with tone numbers like "peng2you5"; punctuation: ["。", ""]
type Wrong = [zh: string, pinyin: string, why: string];
type Sentence = { words: Word[]; en: string }; // the whole correct sentence in order, with natural English
type Question = { id: number } & ( // of the asked question; its fields depend on kind
  | (Sentence & { wrong: Wrong[] }) // gap: exactly 5 wrong
  | (Sentence & { why: string }) // duel
  | Sentence // listen
  | (Sentence & { swap: { right: string; odd: Word; why: string } }) // odd: right is one item of words, odd takes its place
  | { clues: Sentence[]; wrong: Wrong[] } // riddle: exactly 3 clues, 5 wrong
  | (Sentence & { replies: [fits: Sentence, wrong: Sentence & { why: string }, wrong: Sentence & { why: string }] }) // reply
);
export interface Result {
  questions: Question[]; // all but the mystery
  // required if a mystery is asked for
  mystery?: {
    ask: Sentence; // with words and pinyin like every Sentence, never a plain string
    answer: string;
    proof: string; // one item of story, repeated in ZH characters
    why: string; // in English
    story: Sentence[]; // one item for each sentence, one of them with word
  };
}
