import { toaster } from '@/components/Toaster.svelte'
import { llmApiKey } from '@/stores/app'
import OpenAI from 'openai'

function getApiKey(): string {
  const processVars: any = typeof process !== 'undefined' ? process.env : {}
  const key = llmApiKey.value || processVars?.DEEPSEEK_API_KEY || '' //local devmode
  if (!key) {
    toaster.error({
      title: 'Missing API Key',
      description: 'Please set your API key in the settings.',
    })
  }
  return key
}

export async function invoke(systemPrompt: string, userPrompt: string) {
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

  console.log(userPrompt)
  //@ts-ignore
  const completion = await openai.chat.completions.create({
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    model: 'deepseek-flash',
    reasoning_effort: 'none',

    stream: false,
    //@ts-ignore
    thinking: {
      type: 'disabled',
    },
    max_completion_tokens: 2000,
    response_format: {
      type: 'json_object',
    },
  })

  try {
    const parsed = JSON.parse(completion.choices[0].message.content ?? '[]')
    return parsed
  } catch (error) {
    console.error('Error parsing JSON:', error)
    console.error('Raw content:', completion.choices[0].message.content)
    throw error
  }
}
