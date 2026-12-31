import { createUser, phraseInput, type TestUser } from '@/test/api'
import { beforeAll, expect, test } from 'bun:test'

let user: TestUser

beforeAll(async () => {
  user = await createUser()
  await user.request('POST', '/dictionary/phrases', {
    phrases: [
      phraseInput('鴯鶓鳥', 'er2miao2niao3', 'a placeholder'),
      phraseInput('鹦鹉学', 'ying1wu3xue2', 'parrotology'),
      phraseInput('冰箱柜', 'bing1xiang1gui4', 'refrigerator'),
      phraseInput('游水去', 'you2shui3qu4', 'to paddle'),
      phraseInput('蹴鞠球', 'cu4ju1qiu2', 'cuju'),
    ],
  })
})

async function search(query: string) {
  const { status, body, headers } = await user.request<{ charText: string }[]>(
    'GET',
    `/dictionary/search?q=${encodeURIComponent(query)}`,
  )
  expect(status).toBe(200)
  return {
    words: body.map((phrase) => phrase.charText),
    searchedFor: headers.get('x-searched-for'),
  }
}

test.each([
  // traditional characters, other forms and other words mean the same
  ['鸚鵡學', '鹦鹉学', null],
  ['paddled', '游水去', null],
  ['paddling', '游水去', null],
  ['fridge', '冰箱柜', null],
  // the user has not finished typing
  ['parrotol', '鹦鹉学', null],
  // a guess is shown
  ['parotology', '鹦鹉学', 'parrotology'],
  ['refridgerator', '冰箱柜', 'refrigerator'],
  ['i have a refrigerator', '冰箱柜', 'refrigerator'],
  ['the cuju players', '蹴鞠球', 'cuju'],
])('%s finds %s', async (query, word, searchedFor) => {
  expect(await search(query)).toEqual({
    words: expect.arrayContaining([word]),
    searchedFor,
  })
})

test('nothing is guessed for what has nothing in common with a word', async () => {
  for (const query of [
    'qqqqqqqq',
    '1912',
    'x"y OR z*',
    '锇锇锇',
    'fei fan du',
    'a'.repeat(500),
  ])
    expect(await search(query)).toEqual({ words: [], searchedFor: null })
})
