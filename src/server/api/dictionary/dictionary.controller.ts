import { Elysia, t } from 'elysia'
import { CharactersService } from './characters/characters.service'
import { flashcardsController } from '../flashcards/flashcards.controller'
import { PhrasesService } from './phrases/phrases.service'
import { stripToSchema } from '../response'
import { CharacterDto } from './characters/characters.schema'
import { PhraseDto } from './phrases/phrases.schema'
import { deriveUserHelper } from '../context'
export const dictionaryController = new Elysia({ prefix: '/dictionary' })
  .derive(deriveUserHelper)
  .get(
    '/characters',
    async ({ query }) =>
      stripToSchema(
        t.Array(CharacterDto.output.get),
        await CharactersService.getCharacters(query.q),
      ),
    {
      query: t.Object({
        q: t.Array(t.String()),
      }),
    },
  )
  .get(
    '/charactersPinyin',
    async ({ query }) =>
      stripToSchema(
        t.Array(t.Object({ char: t.String(), pinyin: t.String() })),
        await CharactersService.getCharactersPinyin(query.chars),
      ),
    {
      query: t.Object({
        chars: t.Array(t.String()),
      }),
    },
  )
  .get(
    '/phrases/ids',
    async ({ query }) => {
      return stripToSchema(
        t.Array(t.Object({ id: t.Number(), key: t.String() })),
        await PhrasesService.getPhraseIdsFromKeys(query.keys),
      )
    },
    {
      query: t.Object({
        keys: t.Array(t.String()),
      }),
    },
  )
  .get(
    '/phrases',
    async ({ query }) =>
      stripToSchema(
        t.Array(PhraseDto.output.get),
        await PhrasesService.getPhrases(query.q),
      ),
    {
      query: t.Object({
        q: t.Array(t.String()),
      }),
    },
  )
  .post(
    '/phrases',
    async ({ body }) => {
      const result = await PhrasesService.addPhrases(body.phrases)

      return stripToSchema(
        t.Array(t.Object({ id: t.Number(), key: t.String() })),
        result,
      )
    },
    {
      body: t.Object({
        phrases: t.Array(PhraseDto.input.post),
      }),
    },
  )
  .get(
    '/search',
    async ({ query, user }) =>
      stripToSchema(
        t.Array(PhraseDto.output.get),
        await PhrasesService.searchPhrases(query.q, user.id),
      ),
    {
      query: t.Object({
        q: t.String(),
      }),
    },
  )
  .use(flashcardsController)
