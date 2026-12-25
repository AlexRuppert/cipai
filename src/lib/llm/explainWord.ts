import { invoke } from './ai'
import { explainRequest, parseExplanation, type ExplainAnswer, type WordToExplain } from './parseExplanation'
import { systemPrompts } from './systemPrompts'

const MAX_TOKENS = 600

export async function explainWord(word: WordToExplain): Promise<ExplainAnswer> {
  const response = await invoke(
    systemPrompts.explainWord,
    JSON.stringify(explainRequest(word)),
    MAX_TOKENS,
  )
  return parseExplanation(response, word)
}
