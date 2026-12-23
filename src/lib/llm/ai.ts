import { toaster } from '@/components/Toaster.svelte'
import { llmApiKey } from '@/stores/app'
import OpenAI from 'openai'

function getApiKey(): string {
  const processVars: Record<string, string | undefined> =
    typeof process !== 'undefined' ? process.env : {}
  const key = llmApiKey.value || processVars.DEEPSEEK_API_KEY || '' //local devmode
  if (!key) {
    toaster.error({
      title: 'Missing API Key',
      description: 'Please set your API key in the settings.',
    })
  }
  return key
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

  const openai = new OpenAI({
    baseURL: 'https://api.deepseek.com',
    apiKey,
    dangerouslyAllowBrowser: true,
  })

  // `thinking` is a DeepSeek extension of the OpenAI request
  const request: OpenAI.ChatCompletionCreateParamsNonStreaming & {
    thinking: { type: 'disabled' }
  } = {
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    model: 'deepseek-flash',
    reasoning_effort: 'none',

    stream: false,
    thinking: {
      type: 'disabled',
    },
    max_completion_tokens: 2000,
    response_format: {
      type: 'json_object',
    },
  }
  const completion = await openai.chat.completions.create(request)

  try {
    return JSON.parse(completion.choices[0].message.content ?? '[]')
  } catch (error) {
    console.error('Error parsing JSON:', error)
    console.error('Raw content:', completion.choices[0].message.content)
    throw error
  }
}
