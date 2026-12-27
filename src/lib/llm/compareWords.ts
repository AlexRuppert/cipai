import { invoke } from './ai'
import { parseComparison, type ComparedWord, type Comparison } from './parseComparison'

const MAX_TOKENS = 1000

export async function compareWords(words: ComparedWord[]): Promise<Comparison> {
  const request = words.map(({ charText, pinyinText }) => ({
    word: charText,
    pinyin: pinyinText,
  }))
  const response = await invoke(
    'compareWords',
    JSON.stringify(request),
    MAX_TOKENS,
  )
  return parseComparison(response, words)
}
