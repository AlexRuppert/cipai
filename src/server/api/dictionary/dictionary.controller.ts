import { cleanCorrection, findProblem } from '@/lib/dictionary/entry-content'
import { cleanMemoryAid } from '@/lib/dictionary/memory-aid'
import { SEARCHED_FOR } from '@/lib/search/searched-for'
import { Elysia, t } from 'elysia'
import { CharactersService } from './characters/characters.service'
import { PhraseMaintenance } from './phrases/phraseMaintenance'
import { PhrasesService } from './phrases/phrases.service'
import { stripToSchema } from '../response'
import { CharacterDto } from './characters/characters.schema'
import { PhraseDto } from './phrases/phrases.schema'
import { deriveUserHelper } from '../context'
import { UNRANKED } from '@/server/db/from-dictionary'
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
  // Written by AI in the browser of a user, and seen by everyone.
  .put(
    '/characters/memory-aid',
    ({ body, status }) => {
      const memoryAid = body.memoryAid && cleanMemoryAid(body.memoryAid)
      if (memoryAid === '') return status(422, 'The memory aid is empty.')
      if (!CharactersService.saveAiAnswer(body.key, { memoryAid }))
        return status(404, 'This character does not exist.')
      return stripToSchema(CharacterDto.output.memoryAid, { memoryAid })
    },
    {
      body: CharacterDto.input.memoryAid,
    },
  )
  .put(
    '/characters/word-family',
    ({ body: { key, wordFamily }, status }) => {
      if (!CharactersService.saveAiAnswer(key, { wordFamily }))
        return status(404, 'This character does not exist.')
      return stripToSchema(CharacterDto.output.wordFamily, { wordFamily })
    },
    {
      body: CharacterDto.input.wordFamily,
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
      // entries of the source dictionary, and frequency ranks, come from the seeds only
      const phrases = body.phrases.map((phrase) => ({
        ...phrase,
        source: AI_SOURCE,
        rank: UNRANKED,
        segments: phrase.segments?.map((segment) => ({
          ...segment,
          source: AI_SOURCE,
          rank: UNRANKED,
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
  // For AI entries only, and seen by everyone. A conflict returns the entry as it is now.
  .put(
    '/phrases/correction',
    async ({ body, status }) => {
      const changes = cleanCorrection(body.changes)
      const problem = findProblem(changes)
      if (problem) return status(422, problem)

      const result = PhraseMaintenance.correctAiPhrase(
        body.key,
        body.from,
        changes,
      )
      if (result === 'not-ai') {
        return status(403, 'Only AI entries can be corrected here.')
      }
      const [phrase] = await PhrasesService.getPhrases([body.key])
      if (result === 'not-found' || !phrase) {
        return status(404, 'This entry no longer exists.')
      }
      const entry = stripToSchema(PhraseDto.output.get, phrase)
      return result === 'conflict' ? status(409, entry) : entry
    },
    {
      body: PhraseDto.input.correctionRequest,
    },
  )
  // Written by AI in the browser of a user, and seen by everyone.
  .put(
    '/phrases/explanation',
    async ({ body, status }) => {
      const { key, explanation, ...additions } = body
      const problem = findProblem(cleanCorrection(additions))
      if (problem) return status(422, problem)

      const isSaved = PhraseMaintenance.saveExplanation(
        key,
        explanation,
        additions,
      )
      const [phrase] = isSaved ? await PhrasesService.getPhrases([key]) : []
      if (!phrase) return status(404, 'This entry does not exist.')
      return stripToSchema(PhraseDto.output.get, phrase)
    },
    {
      body: PhraseDto.input.explanationRequest,
    },
  )
  .put(
    '/phrases/example-explanation',
    ({ body: { key, sentence, explanation }, status }) =>
      PhraseMaintenance.saveExampleExplanation(key, sentence, explanation)
        ? { isSaved: true }
        : status(404, 'There is no entry with this example.'),
    {
      body: PhraseDto.input.exampleExplanationRequest,
    },
  )
  .get(
    '/search',
    async ({ query, user, set }) => {
      const { results, searchedFor } = await PhrasesService.search(
        query.q,
        user.id,
      )
      // not in the body, because apps from before an update still read a list
      if (searchedFor) set.headers[SEARCHED_FOR] = searchedFor
      return stripToSchema(phraseList, results)
    },
    {
      query: t.Object({
        q: t.String(),
      }),
    },
  )
