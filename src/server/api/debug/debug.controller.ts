import { deriveUserHelper } from '@/server/api/context'
import { restoreTestLibrary } from '@/seeding/test-library'
import Elysia, { t } from 'elysia'
import { DebugService } from './debug.service'

/** Tools for trying out reviews, on the user's own cards. Only with DEBUG_TOOLS=1. */
export const debugController = new Elysia({ prefix: '/debug' })
  .derive(deriveUserHelper)
  .get('schedule', ({ user }) => ({
    schedule: DebugService.isEnabled()
      ? DebugService.advance(user.id, 0)
      : null,
    canRestore: DebugService.canRestore(user.id),
  }))
  .post('restore', async ({ user, status }) => {
    if (!DebugService.canRestore(user.id)) return status(404)
    await restoreTestLibrary(user.id)
    return DebugService.advance(user.id, 0)
  })
  .post(
    'advance',
    ({ body, user, status }) => {
      if (!DebugService.isEnabled()) return status(404)
      return body.days === 'next-due'
        ? DebugService.advanceToNextDue(user.id)
        : DebugService.advance(user.id, body.days)
    },
    {
      body: t.Object({
        days: t.Union([
          t.Literal('next-due'),
          t.Number({ minimum: 0, maximum: 3650 }),
        ]),
      }),
    },
  )
