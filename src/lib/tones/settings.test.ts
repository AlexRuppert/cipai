import { expect, test } from 'bun:test'
import { DEFAULT_SETTINGS, parseSettings } from './settings'

test('settings survive storing, and damaged ones are replaced', () => {
  const settings = {
    skill: 'speak',
    method: 'recognition',
    range: { low: 12, high: 20, takes: 3 },
  } as const
  expect(parseSettings(JSON.stringify(settings))).toEqual(settings)
  for (const stored of [null, '', '{', '7', '{"skill":1,"range":{"low":2}}'])
    expect(parseSettings(stored)).toEqual(DEFAULT_SETTINGS)
})
