import { readWords } from '../grammar/grammar'
import type { OwnSentence } from '../grammar/own-sentences'
import { writeWord } from '../llm/ai-words'
import { shuffle } from '../training/certainty'
import type { PlannedQuestion, PlannedWord } from './plan'
import {
  MIN_HEARD_WORDS,
  piecesOf,
  textOf,
  type ListenQuestion,
  type MixedRound,
} from './round'

/** Longer ones have too many words to put in order. */
const MAX_LENGTH = 20

const withoutParts = (marked: string) =>
  readWords(marked)
    .map(({ text, pinyin }) => writeWord({ text, pinyin }))
    .join(' ')

/** A sentence with the word that AI wrote earlier and that the user has not built yet. */
export function findSaved(
  { word }: PlannedWord,
  rounds: readonly MixedRound[],
  own: readonly OwnSentence[],
  random: () => number = Math.random,
  /** Chosen for this round already. */
  taken: ReadonlySet<string> = new Set(),
): ListenQuestion | undefined {
  const questions = rounds.flatMap((round) => round.questions)
  const heard = new Set(
    questions.flatMap((q) => (q.kind === 'listen' ? textOf(q.sentence) : [])),
  )
  const sentences = [
    ...questions.flatMap((q) =>
      q.kind === 'gap' || q.kind === 'duel' || q.kind === 'odd'
        ? { sentence: q.sentence, en: q.en }
        : [],
    ),
    ...own.map(({ marked, en }) => ({ sentence: withoutParts(marked), en })),
  ]
  return shuffle(sentences, random).flatMap(({ sentence, en }) => {
    const text = textOf(sentence)
    const same = readWords(sentence).filter((item) => item.text === word)
    const isUsable =
      same.length === 1 &&
      !heard.has(text) &&
      !taken.has(text) &&
      [...text].length <= MAX_LENGTH &&
      piecesOf(sentence).length >= MIN_HEARD_WORDS
    return isUsable
      ? { kind: 'listen' as const, word: writeWord(same[0]!), sentence, en }
      : []
  })[0]
}

/** What can be asked with saved sentences costs nothing. */
export const withSaved = (
  planned: PlannedQuestion[],
  rounds: readonly MixedRound[],
  own: readonly OwnSentence[],
): PlannedQuestion[] => {
  const taken = new Set<string>()
  return planned.map((question) => {
    const ready =
      question.kind === 'listen'
        ? findSaved(question.word, rounds, own, Math.random, taken)
        : undefined
    if (ready) taken.add(textOf(ready.sentence))
    return ready ? { ...question, ready } : question
  })
}
