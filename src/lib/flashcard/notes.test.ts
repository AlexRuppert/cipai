import { expect, test } from 'bun:test'
import {
  cleanNote,
  hasMemoryAid,
  linesOf,
  matchesNote,
  newerNote,
  withMemoryAid,
} from './notes'

test('a note is plain text with line breaks', () => {
  expect(cleanNote('  hand 手\r\nover eye 目 \n')).toBe('hand 手\nover eye 目')
  expect(cleanNote('a\n\n \n\n\nb')).toBe('a\n\nb')
  expect(cleanNote('a\0b\u001b\tc')).toBe('ab\tc')
  expect(cleanNote('<b>1 & 2</b>')).toBe('<b>1 & 2</b>')
  for (const empty of [null, '', ' \n\t ', '\0']) {
    expect(cleanNote(empty)).toBeNull()
  }
})

test('a search needs every word, in any order and case', () => {
  const note = 'Hand 手 over EYE\nseen in Köln'
  for (const found of ['eye', 'eye hand', '手', 'KÖLN', 'Ko\u0308ln']) {
    expect(matchesNote(note, found)).toBe(true)
  }
  for (const missing of ['ear', 'hand ear', '', ' ', '\0', '%', 'h_nd']) {
    expect(matchesNote(note, missing)).toBe(false)
  }
})

test('a note saved here replaces only an older one', () => {
  const at = (time: number, note: string | null) => ({
    note,
    updatedAt: new Date(time),
  })
  expect(newerNote(at(1, 'old'))).toBe('old')
  expect(newerNote(at(1, 'old'), at(2, 'new'))).toBe('new')
  expect(newerNote(at(1, 'old'), at(2, null))).toBeNull()
  // deleted on another device and loaded again since
  expect(newerNote(at(3, null), at(2, 'new'))).toBeNull()
})

test('a memory aid of AI never replaces what the user wrote', () => {
  expect(withMemoryAid('', 'a')).toBe('🤖 a')
  expect(withMemoryAid('mine\n', 'a')).toBe('mine\n🤖 a')
  expect(withMemoryAid('mine\n🤖 old\nmore', 'new')).toBe('mine\n🤖 new\nmore')
  // without the mark the line is the user's own
  expect(withMemoryAid('old', 'new')).toBe('old\n🤖 new')
})

test('knows the line that AI wrote', () => {
  expect(hasMemoryAid('mine 🤖')).toBe(false)
  expect(hasMemoryAid('mine\n🤖 aid')).toBe(true)
  expect(linesOf('mine\n🤖 aid')).toEqual([
    { text: 'mine', isAi: false },
    { text: 'aid', isAi: true },
  ])
})
