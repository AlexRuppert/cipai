import { llmApiKey } from '@/stores/app'
import { requestJson } from './deepseek'

function getApiKey(): string {
  const processVars: Record<string, string | undefined> =
    typeof process !== 'undefined' ? process.env : {}
  return llmApiKey.value || processVars.DEEPSEEK_API_KEY || '' //local devmode
}

export async function invoke(
  systemPrompt: string,
  userPrompt: string,
): Promise<unknown> {
  const apiKey = getApiKey()
  if (!apiKey) {
    throw new Error(
      'Missing API key. Set it in Settings before using AI search.',
    )
  }
  return requestJson(apiKey, systemPrompt, userPrompt)
}
