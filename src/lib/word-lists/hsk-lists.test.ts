import { expect, test } from 'bun:test'
import { createHskList, HSK_LISTS } from './hsk-lists'

test.each(HSK_LISTS)(
  '$name has all its words, in parts of 25',
  async (list) => {
    const { name, words = [] } = await createHskList(list.level)
    expect(name).toBe(list.name)
    expect(words).toHaveLength(list.words)
    expect(new Set(words.map(({ charText }) => charText)).size).toBe(list.words)
    expect(
      words.every(({ pinyinText }) => /^[a-zü]+[1-5]/.test(pinyinText!)),
    ).toBe(true)
    const sizes = [
      ...Map.groupBy(words, ({ section }) => section).values(),
    ].map((part) => part.length)
    expect(sizes.slice(0, -1).every((size) => size === 25)).toBe(true)
    expect(sizes).toHaveLength(Math.ceil(list.words / 25))
  },
)
