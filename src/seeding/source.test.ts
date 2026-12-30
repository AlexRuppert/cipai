import { expect, test } from 'bun:test'
import { readEntry } from './source'

const read = (...english: string[]) => {
  const { definitions, measureWords } = readEntry({
    traditional: '書',
    simplified: '书',
    pinyin: 'shu1',
    english,
  })
  return { definitions, measureWords }
}

test('texts have simplified characters and tone marks', () => {
  expect(
    read(
      'variant of 裡|里[li3]',
      'abbr. for B型超聲|B型超声[B xing2 chao1 sheng1]',
      'the green one 綠|绿[lu:4], also 綠色|绿色[lu : 4 se4] or 藍|蓝',
      'also pr. [hao3chu4]',
      '(from Taiwanese 萵仔菜, Tai-lo pr. [ue-á-tshài])',
    ).definitions,
  ).toEqual([
    'variant of 里[lǐ]',
    'abbr. for B型超声[B xíng chāo shēng]',
    'the green one 绿[lǜ], also 绿色[lǜ sè] or 蓝',
    'also pr. [hǎochù]',
    '(from Taiwanese 萵仔菜, Tai-lo pr. [ue-á-tshài])',
  ])
})

test('measure words are taken out of the texts, in their order', () => {
  expect(read('book', 'CL:本[ben3],冊|册[ce4],部[bu4]')).toEqual({
    definitions: ['book'],
    measureWords: ['本', '册', '部'],
  })
  expect(
    read('cabbage (CL:棵[ke1], 個|个[ge4]); Chinese cabbage', 'paper'),
  ).toEqual({
    definitions: ['cabbage; Chinese cabbage', 'paper'],
    measureWords: ['棵', '个'],
  })
  expect(read('to read').measureWords).toEqual([])
})

test('a character has the frequency of its reading, whatever its form', () => {
  const countOf = (traditional: string, simplified: string, pinyin: string) =>
    readEntry({ traditional, simplified, pinyin, english: ['x'] }).statistics
      .pinyinFrequency ?? 0
  expect(countOf('長', '长', 'chang2')).toBeGreaterThan(0)
  expect(countOf('綠', '绿', 'lu:4')).toBeGreaterThan(
    countOf('綠', '绿', 'lu4'),
  )
})
