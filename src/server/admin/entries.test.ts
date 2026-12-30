import { AI_SOURCE } from '@/server/db/schema'
import { findOrphans } from '@/server/db/orphans'
import { PhrasesService } from '@/server/api/dictionary/phrases/phrases.service'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import { createUser, phraseInput, segmentInput } from '@/test/api'
import { afterEach, describe, expect, test } from 'bun:test'
import { correctEntry, deleteEntry, describeEntry } from './entries'
import { refreshEntries } from './update-dictionary'

afterEach(() => expect(findOrphans()).toEqual([]))

const add = (phrase: PhraseDto.Input.Post) =>
  PhrasesService.addPhrases([phrase])
const ai = (charText: string, pinyin: string, meaning: string) => ({
  ...phraseInput(charText, pinyin, meaning),
  source: AI_SOURCE,
})

describe('finding an entry', () => {
  test('asks for the pinyin if there are several, in any notation', async () => {
    await add(phraseInput('重', 'zhong4', 'heavy'))
    await add(phraseInput('重', 'chong2', 'again'))
    expect(describeEntry('重')).rejects.toThrow(/--pinyin.*zhong4.*chong2/)
    expect(describeEntry('重', 'zhong1')).rejects.toThrow('only')
    for (const pinyin of ['chong2', 'chóng']) {
      const { content } = await describeEntry('重', pinyin)
      expect(content.definitions).toEqual(['again'])
    }
  })

  test('says that there is none', () => {
    expect(describeEntry('没这个')).rejects.toThrow('no entry')
  })
})

describe('correcting an entry', () => {
  test('changes an original one only when confirmed, and protects it from seeding', async () => {
    await add({ ...phraseInput('错', 'cuo4', 'old'), measureWord: '个' })
    const correct = (isConfirmed: boolean) =>
      correctEntry(
        { charText: '错' },
        { definitions: [' wrong ', 'wrong', 'mistake'], measureWord: null },
        isConfirmed,
      )
    const { entry, after } = await correct(false)
    expect(entry.content.definitions).toEqual(['old'])
    expect((await describeEntry('错')).content).toEqual(entry.content)
    expect(after).toEqual({
      definitions: ['wrong', 'mistake'],
      measureWord: null,
      example: null,
    })

    expect((await correct(true)).after).toEqual(after)
    await refreshEntries([phraseInput('错', 'cuo4', 'seed')])
    const saved = await describeEntry('错')
    expect(saved.content).toEqual(after)
    expect(saved.isCorrected).toBe(true)
  })

  test('refuses nothing to do and incomplete contents', async () => {
    await add(phraseInput('缺', 'que1', 'lack'))
    const correct = (changes: Parameters<typeof correctEntry>[1]) =>
      correctEntry({ charText: '缺' }, changes, true)
    expect(correct({})).rejects.toThrow('what to change')
    expect(correct({ definitions: [' '] })).rejects.toThrow('at least one')
    expect(
      correct({
        example: { charText: '缺水。', pinyinText: '', translation: 'x' },
      }),
    ).rejects.toThrow('pinyin')
    expect((await describeEntry('缺')).isCorrected).toBe(false)
  })
})

describe('deleting an entry', () => {
  test('explains why an original one stays', async () => {
    await add(phraseInput('原', 'yuan2', 'original'))
    expect(deleteEntry({ charText: '原' }, true)).rejects.toThrow('original')
    expect((await describeEntry('原')).isRetired).toBe(false)
  })

  test('removes an unused one only when confirmed', async () => {
    await add(ai('删删', 'shan1 shan1', 'x'))
    const remove = (isConfirmed: boolean) =>
      deleteEntry({ charText: '删删' }, isConfirmed)
    expect((await remove(false)).result).toBe('removed')
    expect((await describeEntry('删删')).isRetired).toBe(false)
    expect((await remove(true)).result).toBe('removed')
    expect(describeEntry('删删')).rejects.toThrow('no entry')
  })

  test('predicts that one in use is retired, by a card or a longer phrase', async () => {
    const [{ id }] = await add(ai('用用', 'yong4 yong4', 'x'))
    const user = await createUser()
    await user.request('POST', '/flashcards', { phraseId: id })
    await add({
      ...ai('部件', 'bu4 jian4', 'x'),
      segments: [
        { ...segmentInput('部', 'bu4', 'part', 0), source: AI_SOURCE },
      ],
    })
    for (const charText of ['用用', '部']) {
      for (const isConfirmed of [false, true]) {
        const { result } = await deleteEntry({ charText }, isConfirmed)
        expect(result).toBe('retired')
        const { isRetired } = await describeEntry(charText)
        expect(isRetired).toBe(isConfirmed)
      }
    }
  })
})
