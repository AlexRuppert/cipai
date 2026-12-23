import '@/test/api'
import db from '@/server/db/connection'
import {
  characterComponentsTable,
  charactersTable,
  phrasesTable,
} from '@/server/db/schema'
import { eq } from 'drizzle-orm'
import { expect, test } from 'bun:test'
import { repairUmlautPinyin } from './repair-pinyin'

const addPhrase = (charText: string, pinyin: string, noTones: string) =>
  db
    .insert(phrasesTable)
    .values({
      charText,
      key: `${charText}-${pinyin}`,
      pinyinText: pinyin,
      pinyinTextNoTones: noTones,
      examplePinyinText: pinyin,
    })
    .returning()
    .get()

const phrase = (id: number) =>
  db.select().from(phrasesTable).where(eq(phrasesTable.id, id)).get()!

test('corrects stored pinyin in place, once, and leaves the rest alone', () => {
  const daughter = addPhrase('钕儿', 'nu53er2', 'nuer')
  const omit = addPhrase('省略', 'sheng3lu5e4', 'shenglue')
  // neutral lu followed by another syllable, and another neutral u
  const erhua = addPhrase('轱辘儿', 'gu1lu5er2', 'guluer')
  const tofu = addPhrase('豆腐', 'dou4fu5', 'doufu')
  db.insert(charactersTable)
    .values({
      char: '绿',
      trad: '綠',
      key: '绿-lu54',
      pinyin: 'lu54',
      definitions: ['green'],
    })
    .run()
  db.insert(characterComponentsTable)
    .values({ char: '吕', pinyin: 'lu53' })
    .run()

  expect(repairUmlautPinyin()).toMatchObject({ repaired: 4 })

  expect(phrase(daughter.id)).toMatchObject({
    key: '钕儿-nv3er2',
    pinyinText: 'nv3er2',
    pinyinTextNoTones: 'nver',
    examplePinyinText: 'nv3er2',
  })
  expect(phrase(omit.id).pinyinText).toBe('sheng3lve4')
  expect(phrase(erhua.id)).toEqual(erhua)
  expect(phrase(tofu.id)).toEqual(tofu)
  expect(db.select().from(charactersTable).all()).toContainEqual(
    expect.objectContaining({ key: '绿-lv4', pinyin: 'lv4' }),
  )
  expect(db.select().from(characterComponentsTable).all()).toContainEqual(
    expect.objectContaining({ char: '吕', pinyin: 'lv3' }),
  )
  expect(repairUmlautPinyin()).toMatchObject({ repaired: 0 })
})

test('reports an entry whose correct form already exists', () => {
  const wrong = addPhrase('膂', 'lu53', 'lu')
  addPhrase('膂', 'lv3', 'lv')

  expect(repairUmlautPinyin()).toEqual({ repaired: 0, skipped: ['膂-lu53'] })
  expect(phrase(wrong.id)).toEqual(wrong)
})
