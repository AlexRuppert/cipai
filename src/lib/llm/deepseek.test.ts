import { afterEach, expect, mock, test } from 'bun:test'

import { requestJson } from './deepseek'

const originalFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = originalFetch
})

function answerWith(respond: () => Promise<Response>) {
  const fake = mock((_url: string, _init: RequestInit) => respond())
  globalThis.fetch = fake as unknown as typeof fetch
  return fake
}

const completion = (content: string, finish_reason = 'stop') =>
  Response.json({ choices: [{ message: { content }, finish_reason }] })

test('sends the prompts with the key and returns the parsed answer', async () => {
  const fake = answerWith(async () => completion('[{"input":"a"}]'))
  expect(await requestJson('key', 'system', 'user', 600)).toEqual([{ input: 'a' }])

  const [url, init] = fake.mock.calls[0]
  expect(url).toBe('https://api.deepseek.com/chat/completions')
  expect(new Headers(init.headers).get('authorization')).toBe('Bearer key')
  expect(JSON.parse(init.body as string)).toMatchObject({
    messages: [
      { role: 'system', content: 'system' },
      { role: 'user', content: 'user' },
    ],
    response_format: { type: 'json_object' },
    max_completion_tokens: 600,
  })
})

test('sends an image in the cheapest way, without an empty text', async () => {
  const fake = answerWith(async () => completion('{}'))
  await requestJson('key', 'system', '', 60, {
    image: 'data:image/png;base64,AA',
  })
  const { messages } = JSON.parse(fake.mock.calls[0][1].body as string)
  expect(messages[1].content).toEqual([
    {
      type: 'image_url',
      image_url: { url: 'data:image/png;base64,AA', detail: 'low' },
    },
  ])
})

test('says that an answer was cut off, not that its format is wrong', async () => {
  answerWith(async () => completion('{"text": "很长', 'length'))
  expect(requestJson('key', '', '', 600)).rejects.toThrow('cut off')
})

test.each([
  [401, 'API key'],
  [402, 'credit'],
  [429, 'busy'],
  [500, '500'],
])('explains status %i', async (status, text) => {
  answerWith(async () => new Response('{}', { status }))
  expect(requestJson('key', '', '', 600)).rejects.toThrow(text)
})

test('explains a missing connection, a timeout and an unreadable answer', async () => {
  answerWith(() => Promise.reject(new TypeError('Load failed')))
  expect(requestJson('key', '', '', 600)).rejects.toThrow('could not be reached')

  answerWith(() => Promise.reject(new DOMException('', 'TimeoutError')))
  expect(requestJson('key', '', '', 600)).rejects.toThrow('too long')

  answerWith(async () => completion('{"cut": of'))
  expect(requestJson('key', '', '', 600)).rejects.toThrow('unexpected format')
})
