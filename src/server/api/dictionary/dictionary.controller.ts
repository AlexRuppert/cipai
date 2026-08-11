import { Elysia, t } from 'elysia'
import { DictionaryService } from './dictionary.service'
import { CharactersService } from './characters/characters.service'
export const dictionaryController = new Elysia({ prefix: '/dictionary' }).get(
  '/characters',
  async ({ query }) => CharactersService.getCharacters(query.q),
  {
    query: t.Object({
      q: t.Array(t.String()),
    }),
  },
)

/*
  .get('/words', async ({ query }) => DictionaryService.lookupWords(query.q), {
    query: t.Object({
      q: t.Array(t.String()),
    }),
  })
  .get(
    '/search',
    async ({ query }) => DictionaryService.searchDictionary(query.q),
    {
      query: t.Object({
        q: t.String(),
      }),
    },
  )
*/
