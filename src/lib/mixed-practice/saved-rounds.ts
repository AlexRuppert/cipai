import { isRecord, isText } from '../llm/checks'
import { SAVED_ROUNDS } from './plan'
import type { MixedQuestion, MixedRound } from './round'

const areTexts = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length > 0 && value.every(isText)

const isTranslated = (value: unknown) =>
  isRecord(value) && isText(value.zh) && isText(value.en)
const areTranslated = (value: unknown): value is unknown[] =>
  Array.isArray(value) && value.length > 0 && value.every(isTranslated)

function isQuestion(value: unknown): value is MixedQuestion {
  if (!isRecord(value) || !isText(value.word)) return false
  // rounds from before there were reasons have none
  if (value.why !== undefined && !isText(value.why)) return false
  if (
    value.whys !== undefined &&
    !(isRecord(value.whys) && Object.values(value.whys).every(isText))
  )
    return false
  if (value.kind === 'riddle')
    return areTexts(value.wrong) && areTranslated(value.clues)
  if (value.kind === 'mystery')
    return (
      areTranslated(value.story) &&
      isTranslated(value.ask) &&
      isText(value.answer) &&
      typeof value.proof === 'number' &&
      value.proof in value.story
    )
  if (!isText(value.sentence) || !isText(value.en)) return false
  if (value.kind === 'odd') return isText(value.right) && isText(value.odd)
  if (value.kind === 'listen') return true
  if (value.kind === 'reply')
    return isTranslated(value.reply) && areTexts(value.wrong)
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
