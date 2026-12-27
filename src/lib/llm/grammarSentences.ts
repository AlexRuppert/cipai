import type { OwnSentence } from '@/lib/grammar/own-sentences'
import type { ReaderDto } from '@/server/api/reader/reader.schema'
import { invoke } from './ai'
import {
  grammarSentencesRequest,
  maxTokensForSentences,
  parseGrammarSentences,
  type AskedPoint,
} from './parseGrammarSentences'
import { systemPrompts } from './systemPrompts'

export async function askGrammarSentences(
  points: AskedPoint[],
  material: ReaderDto.Material,
  saved: readonly OwnSentence[],
): Promise<OwnSentence[]> {
  const count = points.reduce((sum, point) => sum + point.count, 0)
  const response = await invoke(
    systemPrompts.grammarSentences,
    JSON.stringify(grammarSentencesRequest(points, material, saved)),
    maxTokensForSentences(count),
  )
  return parseGrammarSentences(response, points, saved)
}
