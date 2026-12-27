import { expect, test } from 'bun:test'
import { app, createUser, phraseInput } from '@/test/api'

test('large responses are compressed for clients that accept it', async () => {
  const user = await createUser()
  const { body } = await user.request<{ id: number }[]>(
    'POST',
    '/dictionary/phrases',
    {
      phrases: [
        {
          ...phraseInput('压缩', 'ya1 suo1', ''),
          definitions: Array(5).fill('compress '.repeat(40)),
        },
      ],
    },
  )
  await user.request('POST', '/flashcards', { phraseId: body[0].id })
  const get = (encoding: string) =>
    app.handle(
      new Request('http://localhost/api/flashcards', {
        headers: { cookie: user.cookie, 'accept-encoding': encoding },
      }),
    )

  const plain = await get('identity')
  const packed = await get('gzip, br')
  const bytes = new Uint8Array(await packed.arrayBuffer())

  expect(plain.headers.get('content-encoding')).toBeNull()
  expect(packed.headers.get('content-encoding')).toBe('gzip')
  expect(packed.headers.get('content-type')).toStartWith('application/json')
  expect(packed.headers.get('content-security-policy')).toBeTruthy()
  expect(new TextDecoder().decode(Bun.gunzipSync(bytes))).toBe(
    await plain.text(),
  )
})
