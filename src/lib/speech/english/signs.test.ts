import { describe, expect, it } from 'bun:test'
import { spellEnglish } from './signs'

const WORDS: Record<string, string> = {
  library: 'lˈIbɹˌɛɹi',
  wear: 'wˈɛɹ',
  something: 'sˈʌmθˌɪŋ',
  book: 'bˈʊk',
  box: 'bˈɑks',
  city: 'sˈɪɾi',
  use: 'jˈus|jˈuz',
  want: 'wˈɑnt',
  stop: 'stˈɑp',
  make: 'mˈAk',
  China: 'ʧˈInə',
}
const spell = (text: string) => spellEnglish(text, (word) => WORDS[word])

describe('spellEnglish', () => {
  it('writes words in the signs of the voice, with their pauses', () => {
    expect(spell('library, book')).toBe('lˈIbɹˌɛɹi, bˈʊk')
    expect(spell('the China')).toBe('ðə ʧˈInə')
  })

  it('reads a word after "to" as a verb', () => {
    expect(spell('to use')).toBe('tə jˈuz')
    expect(spell('use')).toBe('jˈus')
  })

  it('adds the usual endings', () => {
    expect(spell('books')).toBe('bˈʊks')
    expect(spell('boxes')).toBe('bˈɑksᵻz')
    expect(spell('cities')).toBe('sˈɪɾiz')
    expect(spell('wanted')).toBe('wˈɑntᵻd')
    expect(spell('stopped')).toBe('stˈɑpt')
    expect(spell('making')).toBe('mˈAkɪŋ')
    expect(spell('stopping')).toBe('stˈɑpɪŋ')
  })

  it('says what the dictionary shortens, and leaves out what is in brackets', () => {
    expect(spell('to wear sth (clothes)')).toBe('tə wˈɛɹ sˈʌmθˌɪŋ')
  })

  it('gives up on what it cannot say', () => {
    expect(spell('book 書')).toBeNull()
    expect(spell('Zhonghua book')).toBeNull()
    expect(spell('(particle)')).toBeNull()
  })
})

it('says words that are also names in JavaScript', () => {
  expect(spellEnglish('constructor', (word) => `[${word}]`)).toBe(
    '[constructor]',
  )
})
