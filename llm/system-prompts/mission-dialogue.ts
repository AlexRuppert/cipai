// Types to use (Typescript)
type Word = [zh: string, pinyin: string]; // pinyin with tone numbers like "peng2you5"; punctuation: ["。", ""]
type Sentence = { words: Word[]; en: string }; // the whole line in order, with natural English
export interface Result {
  wish: string; // what the learner in lines wants, in English; never goal or a part of it
  lines: (Sentence & { by: "partner" | "learner" })[]; // the example dialogue
  opening: Sentence & { hint: string }; // the first line of the role-play, by partner
}
