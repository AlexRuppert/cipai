import { expect, test } from 'bun:test'
import { digitKey, hotkey, keyForScreen, keyHint } from './shortcuts'

const press = (key: string, more = {}) => ({
  key,
  repeat: false,
  isComposing: false,
  defaultPrevented: false,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  ...more,
})

test('a key belongs to the screen unless it is typed or already used', () => {
  expect(keyForScreen(press('p'), null)).toBe('p')
  expect(keyForScreen(press('p'), 'text')).toBeNull()
  expect(keyForScreen(press('p', { isComposing: true }), null)).toBeNull()
  expect(keyForScreen(press('p', { defaultPrevented: true }), null)).toBeNull()
  expect(keyForScreen(press('p', { repeat: true }), null)).toBeNull()
  expect(keyForScreen(press('p', { ctrlKey: true }), null)).toBeNull()
})

test('with Alt, all but the digits do the same as without', () => {
  const alt = { altKey: true }
  expect(keyForScreen(press('p', alt), null)).toBe('p')
  expect(keyForScreen(press('1', alt), null)).toBeNull()
  expect(keyForScreen(press(' ', alt), null)).toBe(' ')
  expect(keyForScreen(press('ArrowLeft', alt), null)).toBe('ArrowLeft')
  // AltGr on Windows
  const altGr = { altKey: true, ctrlKey: true }
  expect(keyForScreen(press('q', altGr), null)).toBeNull()
})

test('a focused control keeps the keys that operate it', () => {
  expect(keyForScreen(press(' '), 'button')).toBeNull()
  expect(keyForScreen(press('Enter'), 'button')).toBeNull()
  expect(keyForScreen(press('p'), 'button')).toBe('p')
  expect(keyForScreen(press('ArrowLeft'), 'choice')).toBeNull()
  expect(keyForScreen(press('y'), 'choice')).toBe('y')
  // a chosen radio button, such as after a click on "Speak", has no use for Space
  expect(keyForScreen(press(' '), 'chosen')).toBe(' ')
  expect(keyForScreen(press('ArrowLeft'), 'chosen')).toBeNull()
})

test('the title names the key', () => {
  expect(hotkey('Space', 'Play').title).toBe('Play (Space)')
  expect(hotkey('P').title).toBeUndefined()
  expect(keyHint('Alt 1')['aria-keyshortcuts']).toBe('Alt+1')
})

test('only nine choices have a digit', () => {
  expect(digitKey(0)).toBe('1')
  expect(digitKey(8)).toBe('9')
  expect(digitKey(9)).toBeUndefined()
})
