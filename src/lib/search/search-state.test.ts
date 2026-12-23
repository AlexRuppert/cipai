import { describe, expect, it } from 'bun:test'

import { createLatest, createRouteQuery } from './search-state'

describe('createRouteQuery', () => {
  it('does not report a query the user just submitted as new', () => {
    const routeQuery = createRouteQuery()
    routeQuery.record('你好')
    expect(routeQuery.isNew('你好')).toBe(false)
  })

  it('reports links and back navigation once', () => {
    const routeQuery = createRouteQuery()
    routeQuery.record('second')
    expect(routeQuery.isNew('first')).toBe(true)
    expect(routeQuery.isNew('first')).toBe(false)
  })

  it('ignores a route without a query', () => {
    expect(createRouteQuery().isNew(undefined)).toBe(false)
  })
})

describe('createLatest', () => {
  it('only accepts the most recently started request', () => {
    const latest = createLatest()
    const isFirstCurrent = latest.start()
    const isSecondCurrent = latest.start()
    expect(isFirstCurrent()).toBe(false)
    expect(isSecondCurrent()).toBe(true)
  })
})
