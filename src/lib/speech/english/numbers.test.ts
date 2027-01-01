import { expect, it } from 'bun:test'
import { withNumberWords } from './numbers'

it('writes numbers as they are said', () => {
  const said = Object.fromEntries(
    [
      '7',
      '42',
      '300',
      '305',
      '1,250',
      '1998',
      '2024',
      '1000000',
      '3.5',
      '20%',
      '10:30',
      '300 yuan.',
    ].map((text) => [text, withNumberWords(text)]),
  )
  expect(said).toEqual({
    '7': 'seven',
    '42': 'forty two',
    '300': 'three hundred',
    '305': 'three hundred and five',
    '1,250': 'one thousand two hundred and fifty',
    '1998': 'nineteen ninety eight',
    '2024': 'two thousand and twenty four',
    '1000000': 'one million',
    '3.5': 'three point five',
    '20%': 'twenty percent',
    '10:30': 'ten:thirty',
    '300 yuan.': 'three hundred yuan.',
  })
})
