import { t } from 'elysia'

export const idColumn = t.Object({
  id: t.Number(),
})

const DEFAULT_PAGE = 1
const DEFAULT_LIMIT = 1000
const MAX_LIMIT = 1000

export const paginationQuery = t.Object({
  page: t.Optional(t.Numeric({ minimum: 1, default: DEFAULT_PAGE })),
  limit: t.Optional(
    t.Numeric({ minimum: 1, maximum: MAX_LIMIT, default: DEFAULT_LIMIT }),
  ),
})
