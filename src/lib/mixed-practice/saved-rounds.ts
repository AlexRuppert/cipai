import { isRecord, isText } from '../llm/checks'
import { SAVED_ROUNDS } from './plan'
import type { MixedQuestion, MixedRound } from './round'

const areTexts = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length > 0 && value.every(isText)

function isQuestion(value: unknown): value is MixedQuestion {
  if (!isRecord(value) || !isText(value.word)) return false
  if (value.kind === 'riddle')
    return (
      areTexts(value.wrong) &&
      Array.isArray(value.clues) &&
      value.clues.length > 0 &&
      value.clues.every(
        (clue) => isRecord(clue) && isText(clue.zh) && isText(clue.en),
      )
    )
  if (!isText(value.sentence) || !isText(value.en)) return false
  if (value.kind === 'odd') return isText(value.right) && isText(value.odd)
  return (
    (value.kind === 'gap' || value.kind === 'duel') && areTexts(value.wrong)
  )
}

function isRound(value: unknown): value is MixedRound {
  return (
    isRecord(value) &&
    isText(value.id) &&
    isText(value.theme) &&
    Array.isArray(value.questions) &&
    value.questions.length > 0 &&
    value.questions.every(isQuestion) &&
    Array.isArray(value.answers) &&
    value.answers.length <= value.questions.length &&
    value.answers.every((answer) => typeof answer === 'boolean')
  )
}

/** What the device stored. Damaged rounds are left out. */
export const parseRounds = (stored: unknown): MixedRound[] =>
  Array.isArray(stored) ? stored.filter(isRound).slice(0, SAVED_ROUNDS) : []
