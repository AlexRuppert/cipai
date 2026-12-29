import { DEFAULT_USER_SETTINGS } from '@/lib/settings/user-settings'
import { rawDb } from '@/server/db/connection'
import { createUser } from '@/test/api'
import { expect, test } from 'bun:test'
import { withDefaults } from './settings.service'

test('start with defaults and keep only what the user changed', async () => {
  const user = await createUser()
  const other = await createUser()
  expect((await user.request('GET', '/settings')).body).toEqual(
    DEFAULT_USER_SETTINGS,
  )

  await user.request('PATCH', '/settings', { sessionMinutes: 10 })
  const { status, body } = await user.request('PATCH', '/settings', {
    listenWithPinyin: true,
    confirmRatings: true,
    leftHanded: true,
    readOnTap: false,
  })
  expect(status).toBe(200)
  expect(body).toEqual({
    ...DEFAULT_USER_SETTINGS,
    sessionMinutes: 10,
    listenWithPinyin: true,
    confirmRatings: true,
    leftHanded: true,
    readOnTap: false,
  })
  expect((await user.request('GET', '/settings')).body).toEqual(body)
  expect((await other.request('GET', '/settings')).body).toEqual(
    DEFAULT_USER_SETTINGS,
  )

  await other.request('PATCH', '/settings', { sessionMinutes: 3 })
  const stored = rawDb
    .query<{ settings: string }, [string]>(
      'SELECT settings FROM user_settings WHERE user_id = ?',
    )
    .get(other.id)!
  expect(JSON.parse(stored.settings)).toEqual({ sessionMinutes: 3 })
})

test('of a text by AI from before the amounts fall back alone', () => {
  const { textWishes } = DEFAULT_USER_SETTINGS
  expect(
    withDefaults({
      sessionMinutes: 10,
      textWishes: { ...textWishes, learning: 5, newWords: 2, length: 300 },
    }),
  ).toEqual({ ...DEFAULT_USER_SETTINGS, sessionMinutes: 10 })
  const wishes = { ...textWishes, length: 50, kind: 'fable', grammar: 'ai' }
  expect(withDefaults({ textWishes: wishes }).textWishes).toEqual(
    wishes as typeof textWishes,
  )
})

test('refuse invalid values', async () => {
  const user = await createUser()
  for (const body of [
    { sessionMinutes: 0 },
    { retention: 0.8 },
    { listenWithPinyin: 'yes' },
    { confirmRatings: 1 },
    { leftHanded: 'left' },
    { readOnTap: 'no' },
    { weeklyDays: 8 },
    { mixedWishes: { ...DEFAULT_USER_SETTINGS.mixedWishes, formats: [] } },
    { mixedWishes: { ...DEFAULT_USER_SETTINGS.mixedWishes, source: 'all' } },
  ]) {
    expect((await user.request('PATCH', '/settings', body)).status).toBe(422)
  }
})

test('fall back to defaults for stored values that are unknown or invalid', () => {
  expect(
    withDefaults({ sessionMinutes: 'x', listenWithPinyin: true, removed: 1 }),
  ).toEqual({ ...DEFAULT_USER_SETTINGS, listenWithPinyin: true })
})
