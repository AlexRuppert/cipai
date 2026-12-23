import { createUser } from '@/test/api'
import { expect, test } from 'bun:test'
import { rawDb } from './connection'
import { findOrphans } from './orphans'

test('reports rows whose parent is missing', async () => {
  const user = await createUser()
  await user.request('POST', '/tags', { name: 'orphan' })
  expect(findOrphans()).toEqual([])

  rawDb.run('PRAGMA foreign_keys = OFF')
  try {
    rawDb.run('UPDATE tags SET user_id = ? WHERE user_id = ?', [
      'gone',
      user.id,
    ])
    expect(findOrphans()).toEqual([
      { table: 'tags', missingParent: 'user', rows: 1 },
    ])
    rawDb.run('DELETE FROM tags WHERE user_id = ?', ['gone'])
  } finally {
    rawDb.run('PRAGMA foreign_keys = ON')
  }
})
