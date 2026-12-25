import * as lookupDictionaryTs from '@/../llm/system-prompts/lookup-dictionary.ts?raw'
import * as lookupDictionary from '@/../llm/system-prompts/lookup-dictionary.md?raw'
import * as explainWordTs from '@/../llm/system-prompts/explain-word.ts?raw'
import * as explainWord from '@/../llm/system-prompts/explain-word.md?raw'
import * as compareWordsTs from '@/../llm/system-prompts/compare-words.ts?raw'
import * as compareWords from '@/../llm/system-prompts/compare-words.md?raw'
import { withTypes } from './with-types'

export const systemPrompts = {
  lookupDictionary: withTypes(
    lookupDictionaryTs.default,
    lookupDictionary.default,
  ),
  explainWord: withTypes(explainWordTs.default, explainWord.default),
  compareWords: withTypes(compareWordsTs.default, compareWords.default),
}
