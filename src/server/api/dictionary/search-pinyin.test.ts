import { createUser, phraseInput } from '@/test/api'
import { expect, test } from 'bun:test'

test('every spelling of ü finds the same words and characters', async () => {
  const user = await createUser()
  await user.request('POST', '/dictionary/phrases', {
    phrases: [phraseInput('铝箔', 'lv3bo2', 'aluminium foil')],
  })
  const search = async (query: string) => {
    const { body } = await user.request<{ charText: string }[]>(
      'GET',
      `/dictionary/search?q=${encodeURIComponent(query)}`,
    )
    return body.map((phrase) => phrase.charText)
  }

  const spellings = ['lvbo', 'lübo', 'lu:bo', 'lv bo', 'lv3bo2', 'lǚ bó']
  // many type u instead, and the tones may be wrong or missing for a syllable
  const others = ['lubo', 'lu bo', 'lv4bo2', 'lv3 bo']
  for (const query of [...spellings, ...others]) {
    expect([query, await search(query)]).toEqual([
      query,
      expect.arrayContaining(['铝箔']),
    ])
  }
  expect(await search('%')).not.toContain('铝箔')
})

test('typed tones also count in definitions, which are indexed without them', async () => {
  const user = await createUser()
  // zero-width spaces between the syllables, as the source dictionary has them
  await user.request('POST', '/dictionary/phrases', {
    phrases: [
      phraseInput('钛号', 'tai4hao4', 'see [Tài\u200bní\u200bHào]'),
      phraseInput('拟好', 'ni3hao3', 'hello'),
    ],
  })
  const search = async (query: string) => {
    const { body } = await user.request<{ charText: string }[]>(
      'GET',
      `/dictionary/search?q=${encodeURIComponent(query)}`,
    )
    return body.map((phrase) => phrase.charText)
  }

  for (const query of ['nǐ hào', 'nǐ hào'.normalize('NFD'), 'ni3 hao4']) {
    expect(await search(query)).not.toContain('钛号')
  }
  expect(await search('ní hào')).toContain('钛号')
  expect(await search('ni hao')).toContain('钛号')
  expect(await search('nǐ hǎo'.normalize('NFD'))).toContain('拟好')
})

test('spaces count unless every part is pinyin', async () => {
  const user = await createUser()
  await user.request('POST', '/dictionary/phrases', {
    phrases: [phraseInput('阿波', 'a1bo1', 'test entry')],
  })
  const search = async (query: string) => {
    const { body } = await user.request<{ charText: string }[]>(
      'GET',
      `/dictionary/search?q=${encodeURIComponent(query)}`,
    )
    return body.map((phrase) => phrase.charText)
  }

  for (const query of ['abo', 'a bo', 'ā bō', 'a1 bo1']) {
    expect(await search(query)).toContain('阿波')
  }
  for (const query of ['a b', 'á b']) {
    expect(await search(query)).not.toContain('阿波')
  }
})

test('a rare word is found by its exact text among many more frequent ones', async () => {
  const user = await createUser()
  const words = Array.from({ length: 600 }, (_, index) => ({
    ...phraseInput(
      `鱻${String.fromCodePoint(0x4e00 + index)}`,
      'xian1 qi1',
      'filler',
    ),
    rank: index + 1,
  }))
  await user.request('POST', '/dictionary/phrases', {
    phrases: [...words, { ...phraseInput('鱻', 'xian1', 'rare'), rank: 9000 }],
  })
  for (const query of ['鱻', 'xian', 'xian1']) {
    const { body } = await user.request<{ charText: string }[]>(
      'GET',
      `/dictionary/search?q=${encodeURIComponent(query)}`,
    )
    expect(body).toHaveLength(50)
    expect([query, body.map((p) => p.charText)]).toEqual([
      query,
      expect.arrayContaining(['鱻']),
    ])
  }
})

test('other tones only count if no word has the typed ones', async () => {
  const user = await createUser()
  await user.request('POST', '/dictionary/phrases', {
    phrases: [
      phraseInput('锇锫', 'e2pei2', 'osmium test'),
      phraseInput('恶锫', 'e4pei2', 'another test'),
    ],
  })
  const search = async (query: string) => {
    const { body } = await user.request<{ charText: string }[]>(
      'GET',
      `/dictionary/search?q=${encodeURIComponent(query)}`,
    )
    return body.map((phrase) => phrase.charText)
  }
  expect(await search('e2pei2')).toEqual(['锇锫'])
  expect((await search('é pěi')).sort()).toEqual(['恶锫', '锇锫'])
})
