import { isRecord, unexpectedFormat } from './checks'
import { closeJson } from './close-json'

const COMPLETIONS_URL = 'https://api.deepseek.com/chat/completions'
const TIMEOUT_MS = 60_000
/** For a text with its help; 6,000 tokens took about 15 seconds. */
const LONG_TIMEOUT_MS = 180_000

const STATUS_MESSAGES: Record<number, string> = {
  401: 'DeepSeek rejected the API key. Check it in Settings.',
  402: 'The DeepSeek account has no credit left.',
  429: 'DeepSeek is busy. Try again in a moment.',
  503: 'DeepSeek is busy. Try again in a moment.',
}

async function send(
  apiKey: string,
  body: object,
  timeout: number,
): Promise<Response> {
  try {
    return await fetch(COMPLETIONS_URL, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    })
  } catch (error) {
    throw describeNetworkError(error)
  }
}

function describeNetworkError(error: unknown): Error {
  const timedOut = error instanceof Error && error.name === 'TimeoutError'
  return new Error(
    timedOut
      ? 'DeepSeek took too long to answer.'
      : 'DeepSeek could not be reached. Check the connection.',
    { cause: error },
  )
}

/** Cut off at the limit of tokens; the same request would end like this again. */
const isCutOff = (completion: unknown) =>
  isRecord(completion) &&
  Array.isArray(completion.choices) &&
  isRecord(completion.choices[0]) &&
  completion.choices[0].finish_reason === 'length'

async function readText(response: Response): Promise<string> {
  try {
    return await response.text()
  } catch (error) {
    // The timeout also applies while the answer is still arriving.
    throw describeNetworkError(error)
  }
}

export interface RequestOptions {
  /** Sent after the text of the user, which may be empty: `data:image/png;base64,…` */
  image?: string
  /** For long answers that are useful without their end: waits longer, and keeps what was cut off. */
  isLong?: boolean
}

/** Asks for a JSON answer and parses it. Its structure is not checked. */
export async function requestJson(
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  maxTokens: number,
  { image, isLong = false }: RequestOptions = {},
): Promise<unknown> {
  const body = {
    messages: [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: image
          ? [
              ...(userPrompt ? [{ type: 'text', text: userPrompt }] : []),
              { type: 'image_url', image_url: { url: image, detail: 'low' } },
            ]
          : userPrompt,
      },
    ],
    model: 'deepseek-flash',
    reasoning_effort: 'none',
    stream: false,
    thinking: { type: 'disabled' },
    max_completion_tokens: maxTokens,
    response_format: { type: 'json_object' },
  }
  const response = await send(
    apiKey,
    body,
    isLong ? LONG_TIMEOUT_MS : TIMEOUT_MS,
  )
  if (!response.ok) {
    throw new Error(
      STATUS_MESSAGES[response.status] ??
        `DeepSeek answered with an error (${response.status}).`,
    )
  }

  const text = await readText(response)
  let isTooLong = false
  try {
    const completion: { choices: { message: { content: string | null } }[] } =
      JSON.parse(text)
    isTooLong = isCutOff(completion)
    const answer = completion.choices[0].message.content ?? '[]'
    return JSON.parse(isTooLong && isLong ? closeJson(answer) : answer)
  } catch (error) {
    console.error('Unreadable AI answer:', text)
    throw isTooLong
      ? new Error(
          'The answer of AI was too long and was cut off. The same request may fail again and costs tokens each time.',
          { cause: error },
        )
      : unexpectedFormat(error)
  }
}
