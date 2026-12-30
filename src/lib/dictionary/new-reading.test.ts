import { expect, test } from 'bun:test'
import { newReadingOf } from './new-reading'

test('a reading that is gone is the only one with the same syllables, or else the only one', () => {
  const cases: [string, string, string[], string | undefined][] = [
    ['宝宝', 'bao3bao3', ['bao3bao5'], 'bao3bao5'],
    ['匹', 'pi1', ['pi3', 'ya3'], 'pi3'],
    ['孩儿', 'hai2er2', ['hai2r5'], 'hai2r5'],
    // two that are as close
    ['不是', 'bu2shi5', ['bu4shi4', 'bu4shi5'], undefined],
    ['劈柴', 'pi3chai2', ['pi1chai2', 'bo4chai2'], 'pi1chai2'],
    // readings of a single character can have nothing in common
    ['轧', 'ga2', ['ya4'], undefined],
    ['大树', 'da4shu4', [], undefined],
  ]
  for (const [charText, pinyinText, readings, expected] of cases)
    expect([
      charText,
      newReadingOf({ charText, pinyinText }, readings),
    ]).toEqual([charText, expected])
})
