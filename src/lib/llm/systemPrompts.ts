import * as lookupDictionaryTs from '@/../llm/system-prompts/lookup-dictionary.ts?raw'
import * as lookupDictionary from '@/../llm/system-prompts/lookup-dictionary.md?raw'

function injectTypes(type: string, content: string) {
  return `// You are called as an API with following typescript defined json formats: ${type}\n${content}`
}

export const systemPrompts = {
  lookupDictionary: injectTypes(
    lookupDictionaryTs.default,
    lookupDictionary.default,
  ),
}
