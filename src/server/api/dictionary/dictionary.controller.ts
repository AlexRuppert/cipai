import { Elysia, t } from 'elysia'
import { CharactersService } from './characters/characters.service'
import { flashcardsController } from '../flashcards/flashcards.controller'
import { PhrasesService } from './phrases/phrases.service'
import { stripToSchema } from '../response'
import { CharacterDto } from './characters/characters.schema'
import { PhraseDto } from './phrases/phrases.schema'
export const dictionaryController = new Elysia({ prefix: '/dictionary' })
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
  .get(
    '/search',
    async ({ query }) =>
      stripToSchema(
        t.Array(PhraseDto.output.get),
        await PhrasesService.searchPhrases(query.q),
      ),
    {
      query: t.Object({
        q: t.String(),
      }),
    },
  )
  .use(flashcardsController)
