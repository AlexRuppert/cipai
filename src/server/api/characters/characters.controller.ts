import { deriveUserHelper } from '@/server/api/context'
import Elysia from 'elysia'
import { stripToSchema } from '../response'
import { CharactersDto } from './characters.schema'
import { CharacterOverviewService } from './characters.service'

export const charactersController = new Elysia({ prefix: '/characters' })
  .derive(deriveUserHelper)
  .get('', ({ user }) =>
    stripToSchema(
      CharactersDto.output.overview,
      CharacterOverviewService.overview(user.id),
    ),
  )
  .get('training', ({ user }) =>
    stripToSchema(
      CharactersDto.output.trainable,
      CharacterOverviewService.trainable(user.id),
    ),
  )
  .get(
    'training/round',
    ({ query, user }) =>
      stripToSchema(
        CharactersDto.output.round,
        CharacterOverviewService.round([...query.chars], user.id),
      ),
    { query: CharactersDto.input.round },
  )
  .get('parts', ({ user }) =>
    stripToSchema(
      CharactersDto.output.parts,
      CharacterOverviewService.parts(user.id),
    ),
  )
  .get('known', ({ user }) =>
    stripToSchema(
      CharactersDto.output.known,
      CharacterOverviewService.known(user.id),
    ),
  )
