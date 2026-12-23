import { expect, test } from 'bun:test'
import { findSimilar } from './similar-words'

const word = (charText: string, pinyinText: string) => ({
  charText,
  pinyinText,
})
const similar = (
  target: ReturnType<typeof word>,
  others: ReturnType<typeof word>[],
) => findSimilar(target, others).map(({ charText }) => charText)

test('finds words that differ in their tones or in one character', () => {
  const others = [
    word('认识', 'ren4 shi5'),
    word('卖', 'mai4'),
    word('买', 'mai3'),
    word('眼镜', 'yan3 jing4'),
    word('学习', 'xue2 xi2'),
  ]
  expect(similar(word('买', 'mai3'), others)).toEqual(['卖'])
  expect(similar(word('认真', 'ren4 zhen1'), others)).toEqual(['认识'])
  expect(similar(word('眼睛', 'yan3 jing5'), others)).toEqual(['眼镜'])
  expect(similar(word('西安', 'xi1 an1'), [word('先', 'xian1')])).toEqual([])
})

test('one character alone is not similar to every other', () => {
  expect(similar(word('大', 'da4'), [word('小', 'xiao3')])).toEqual([])
})

test('puts the closest first and keeps the list short', () => {
  const others = [
    word('长城', 'chang2 cheng2'),
    word('常', 'chang2'),
    word('场', 'chang3'),
    word('长', 'zhang3'),
  ]
  expect(similar(word('长', 'chang2'), others)).toEqual(['长', '常'])
})
