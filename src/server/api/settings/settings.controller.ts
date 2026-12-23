import { deriveUserHelper } from '@/server/api/context'
import Elysia from 'elysia'
import { UserSettingsDto } from './settings.schema'
import { SettingsService } from './settings.service'

export const settingsController = new Elysia({ prefix: '/settings' })
  .derive(deriveUserHelper)
  .get('', ({ user }) => SettingsService.get(user.id))
  .patch('', ({ body, user }) => SettingsService.update(user.id, body), {
    body: UserSettingsDto.input.patch,
  })
