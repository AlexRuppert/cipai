import { expect, test } from 'bun:test'
import { isNote, isOutdated, translationsOf } from './meaning-text'

test.each([
  'CL:张[zhāng]',
  'surname Xing',
  'two-character surname Situ',
  'Li (surname)',
  'also pr. [pōu]',
  'Taiwan pr. [zhé]',
  'see 的士[dī shì]',
  'see also 族[zú]',
  'see Jiang Ziya 姜子牙[Jiāng Zǐ yá]',
  '(Tw) see 万头攒动[wàn tóu cuán dòng]',
  'same as 南沙群岛[Nán shā Qún dǎo]',
  'used in 囹圄[líng yǔ]',
  '(used in place names)',
  'used in transliteration',
  'abbr. for 北京[Běi jīng]',
  'variant of 糖[táng]',
  'old variant of 倦[juàn]',
  'erhua variant of 开花[kāi huā]',
  '(euphemistic variant of 妈的[mā de])',
  'also written 行星[xíng xīng]',
  'erhua form of 男孩[nán hái]',
  'Kangxi radical 67',
  '"bird" radical in Chinese characters (Kangxi radical 196)',
  '"cover" or "conceal" radical in Chinese characters (Kangxi radical 23)',
  'component in Chinese characters, mirror image of 夂[zhǐ]',
])('%s does not say what the word means', (text) => {
  expect(isNote(text)).toBe(true)
})

test.each([
  'to walk',
  'surname and given name; full name',
  'see you tomorrow',
  'see-saw',
  'the same as',
  '(variant of 才[cái]) just now',
  '(used in negative expressions) (not) the least bit',
  '(used for emphasis) anyway',
  'radical; extreme',
  'component; part',
])('%s says what the word means', (text) => {
  expect(isNote(text)).toBe(false)
})

test('meanings that are no longer used are known by their note', () => {
  expect(isOutdated('(old) famous actor')).toBe(true)
  expect(isOutdated('public execution (old)')).toBe(true)
  expect(isOutdated('(bound form) (old) west')).toBe(true)
  expect(isOutdated('cloth (archaic), esp. of ethnic groups')).toBe(true)
  expect(isOutdated('old variant of 倦[juàn]')).toBe(true)
  expect(isOutdated('old; aged')).toBe(false)
  expect(isOutdated('(literary) dawn')).toBe(false)
})

test('a meaning may have several translations', () => {
  expect(translationsOf('to leave; to part (from)')).toEqual([
    'to leave',
    'to part (from)',
  ])
  expect(translationsOf('(of a person; a thing) new; fresh')).toEqual([
    '(of a person; a thing) new',
    'fresh',
  ])
})
