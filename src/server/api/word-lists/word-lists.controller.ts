import { deriveUserHelper } from '@/server/api/context'
import { idColumn } from '@/server/api/schema'
import { MAX_LIST_WORDS, MAX_LISTS } from '@/lib/word-lists/word-lists'
import Elysia, { status } from 'elysia'
import { stripToSchema } from '../response'
import { WordListDto, WordListsDto } from './word-lists.schema'
import { WordListsService } from './word-lists.service'

export const refuse = (
  problem: 'taken' | 'full' | 'not-found' | 'too-deep',
) => {
  if (problem === 'not-found')
    return status(404, 'This list does not exist any more.')
  if (problem === 'taken')
    return status(409, 'There is a list or section with this name already.')
  if (problem === 'too-deep')
    return status(422, 'A section cannot have sections of its own.')
  return status(
    409,
    `There is room for ${MAX_LISTS} lists and sections with ${MAX_LIST_WORDS.toLocaleString('en')} words in all.`,
  )
}

export const wordListsController = new Elysia({ prefix: '/word-lists' })
  .derive(deriveUserHelper)
  .get('', ({ user }) =>
    stripToSchema(WordListsDto, WordListsService.all(user.id)),
  )
  .get(
    'of',
    ({ query, user }) =>
      stripToSchema(
        WordListDto.output.memberships,
        WordListsService.membershipsOf(query, user.id),
      ),
    { query: WordListDto.input.ofQuery },
  )
  .get(
    ':id/words',
    ({ params, user }) => {
      const words = WordListsService.wordsOf(params.id, user.id)
      if (!words) return refuse('not-found')
      return stripToSchema(WordListDto.output.words, words)
    },
    { params: idColumn },
  )
  .post(
    '',
    ({ body, user }) => {
      const id = WordListsService.create(body, user.id)
      return typeof id === 'number' ? { id } : refuse(id)
    },
    { body: WordListDto.input.post },
  )
  .put(
    ':id',
    ({ params, body, user }) => {
      const result = WordListsService.update(params.id, body, user.id)
      return result === 'saved' ? { isSaved: true } : refuse(result)
    },
    { params: idColumn, body: WordListDto.input.put },
  )
  .delete(
    ':id',
    ({ params, user }) =>
      WordListsService.delete(params.id, user.id)
        ? { isSaved: true }
        : refuse('not-found'),
    { params: idColumn },
  )
  .post(
    ':id/words',
    ({ params, body, user }) => {
      const result = WordListsService.addWords(params.id, body.words, user.id)
      return result === 'saved' ? { isSaved: true } : refuse(result)
    },
    { params: idColumn, body: WordListDto.input.addWords },
  )
  .delete(
    ':id/words',
    ({ params, body, user }) =>
      WordListsService.removeWords(params.id, body.wordIds, user.id)
        ? { isSaved: true }
        : refuse('not-found'),
    { params: idColumn, body: WordListDto.input.removeWords },
  )
  .put(
    ':id/words/move',
    ({ params, body, user }) => {
      const result = WordListsService.moveWords(params.id, body, user.id)
      return result === 'saved' ? { isSaved: true } : refuse(result)
    },
    { params: idColumn, body: WordListDto.input.move },
  )
  .put(
    ':id/words/reading',
    ({ params, body, user }) =>
      WordListsService.setReading(params.id, body, user.id)
        ? { isSaved: true }
        : refuse('not-found'),
    { params: idColumn, body: WordListDto.input.reading },
  )
