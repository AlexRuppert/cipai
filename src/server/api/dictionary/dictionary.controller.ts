import { Elysia, t } from 'elysia'
import { CharactersService } from './characters/characters.service'
import { flashcardsController } from '../flashcards/flashcards.controller'
import { PhrasesService } from './phrases/phrases.service'
export const dictionaryController = new Elysia({ prefix: '/dictionary' })
  .get(
    '/characters',
    async ({ query }) => CharactersService.getCharacters(query.q),
    {
      query: t.Object({
        q: t.Array(t.String()),
      }),
    },
  )
  .get('/phrases', async ({ query }) => PhrasesService.getPhrases(query.q), {
    query: t.Object({
      q: t.Array(t.String()),
    }),
  })
  .get('/search', async ({ query }) => PhrasesService.searchPhrases(query.q), {
    query: t.Object({
      q: t.String(),
    }),
  })
  .use(flashcardsController)
