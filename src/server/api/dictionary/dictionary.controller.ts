import { Elysia, t } from 'elysia'
import { CharactersService } from './characters/characters.service'
import { PhrasesService } from './phrases/phrases.service'
import { stripToSchema } from '../response'
import { CharacterDto } from './characters/characters.schema'
import { PhraseDto } from './phrases/phrases.schema'
import { deriveUserHelper } from '../context'
import { AI_SOURCE } from '@/server/db/schema'

// constants, because stripToSchema compiles each schema object once
const characterList = t.Array(CharacterDto.output.get)
const pinyinList = t.Array(t.Object({ char: t.String(), pinyin: t.String() }))
const phraseIdList = t.Array(t.Object({ id: t.Number(), key: t.String() }))
const phraseList = t.Array(PhraseDto.output.get)

export const dictionaryController = new Elysia({ prefix: '/dictionary' })
  .derive(deriveUserHelper)
  .get(
    '/characters',
    async ({ query }) =>
      stripToSchema(
        characterList,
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
        pinyinList,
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
        phraseIdList,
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
      stripToSchema(phraseList, await PhrasesService.getPhrases(query.q)),
    {
      query: t.Object({
        q: t.Array(t.String()),
      }),
    },
  )
  .post(
    '/phrases',
    async ({ body }) => {
      // entries of the source dictionary come from the seeds only
      const phrases = body.phrases.map((phrase) => ({
        ...phrase,
        source: AI_SOURCE,
        segments: phrase.segments?.map((segment) => ({
          ...segment,
          source: AI_SOURCE,
        })),
      }))
      const result = await PhrasesService.addPhrases(phrases)

      return stripToSchema(phraseIdList, result)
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
        phraseList,
        await PhrasesService.searchPhrases(query.q, user.id),
      ),
    {
      query: t.Object({
        q: t.String(),
      }),
    },
  )
