import { expect, test } from 'bun:test'
import { followReferences } from './references'

const ENTRIES: Record<string, string[]> = {
  '一点-yi1dian3': ['a bit', 'a dot', 'also written 一點'],
  '一点儿-yi1dian3r5': ['erhua variant of 一点[yī diǎn]'],
  '的士-di1shi4': ['taxi', 'surname Di'],
  '计程车-ji4cheng2che1': ['(Tw) see 的士[dī shì]'],
  '出租-chu1zu1': ['see 计程车[jì chéng chē]'],
  '体检-ti3jian3': ['abbr. for 体格检查[tǐ gé jiǎn chá]'],
  '体格检查-ti3ge2jian3cha2': ['health checkup'],
  '回复-hui2fu4': ['to recover', 'Taiwan pr. [x]', 'variant of 回覆[huí fù]'],
  '回覆-hui2fu4': ['to reply', 'to recover'],
  '清新-qing1xin1': ['fresh', 'see 体检[tǐ jiǎn]', 'abbr. for 的士[dī shì]'],
  '坐-zuo4': ['to sit', 'variant of 座[zuò]'],
  '座-zuo4': ['seat'],
  '葡-pu2': ['used in 葡萄[pú tao]'],
  '葡萄-pu2tao5': ['grape'],
  '民族-min2zu2': ['see also 葡萄[pú tao]'],
  '甲-jia3': ['see 乙[yǐ]'],
  '乙-yi3': ['see 甲[jiǎ]', 'see 丙[bǐng]'],
}
const read = (key: string) =>
  followReferences(key, (other) => ENTRIES[other] ?? null)

test('an entry that only refers to another word has its meanings', () => {
  expect(read('一点儿-yi1dian3r5')).toEqual([
    'a bit',
    'a dot',
    'erhua variant of 一点[yī diǎn]',
  ])
  expect(read('体检-ti3jian3')).toEqual([
    'health checkup',
    'abbr. for 体格检查[tǐ gé jiǎn chá]',
  ])
  // over another entry that does the same
  expect(read('出租-chu1zu1')).toEqual(['taxi', 'see 计程车[jì chéng chē]'])
})

test('a word of several characters also has the meanings of its variant', () => {
  expect(read('回复-hui2fu4')).toEqual([
    'to recover',
    'to reply',
    'Taiwan pr. [x]',
    'variant of 回覆[huí fù]',
  ])
  expect(read('坐-zuo4')).toEqual(ENTRIES['坐-zuo4'])
})

test('nothing is taken from words that are only related', () => {
  for (const key of ['清新-qing1xin1', '葡-pu2', '民族-min2zu2', '甲-jia3'])
    expect(read(key)).toEqual(ENTRIES[key])
})
