import { describe, expect, it } from 'bun:test'

import {
  addRecentSearch,
  MAX_RECENT_SEARCHES,
  parseRecentSearches,
} from './recent-searches'

describe('addRecentSearch', () => {
  it('moves a repeated query to the front instead of listing it twice', () => {
    expect(addRecentSearch(['b', 'Cat'], ' cat ')).toEqual(['cat', 'b'])
  })

  it('keeps only the newest ones', () => {
    const full = Array.from({ length: MAX_RECENT_SEARCHES }, (_, i) => `q${i}`)
    const result = addRecentSearch(full, 'new')
    expect(result).toHaveLength(MAX_RECENT_SEARCHES)
    expect(result[0]).toBe('new')
    expect(result).not.toContain(full.at(-1))
  })

  it('ignores an empty query', () => {
    expect(addRecentSearch(['a'], '  ')).toEqual(['a'])
  })
})

describe('parseRecentSearches', () => {
  it('survives missing or damaged storage', () => {
    expect(parseRecentSearches(null)).toEqual([])
    expect(parseRecentSearches('{oops')).toEqual([])
    expect(parseRecentSearches('{"a":1}')).toEqual([])
    expect(parseRecentSearches('["a",1,"",null]')).toEqual(['a'])
  })
})
