import { llmApiKey } from '@/stores/app'
import { requestJson, type RequestOptions } from './deepseek'
import type { systemPrompts } from './systemPrompts'

function getApiKey(): string {
  const processVars: Record<string, string | undefined> =
    typeof process !== 'undefined' ? process.env : {}
  return llmApiKey.value || processVars.DEEPSEEK_API_KEY || '' //local devmode
}

/** The prompts are loaded with the first request, not with the app. */
export async function invoke(
  prompt: keyof typeof systemPrompts,
  userPrompt: string,
  maxTokens: number,
  options?: RequestOptions,
): Promise<unknown> {
  const apiKey = getApiKey()
  if (!apiKey) {
    throw new Error(
      'Missing API key. Set it in Settings before using AI.',
    )
  }
  const { systemPrompts } = await import('./systemPrompts')
  return requestJson(apiKey, systemPrompts[prompt], userPrompt, maxTokens, options)
}
