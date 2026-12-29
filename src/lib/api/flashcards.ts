import { client } from './client'
import { errorHandler } from './error-handler'
import { LocalDictionaryApi } from './dictionary'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import type { FlashcardDirectionsDto } from '@/server/api/fsrs/fsrs.schema'
import type {
  FlashcardDto,
  MixedPracticeDto,
  MixedPracticeInput,
  SelectionDto,
} from '@/server/api/flashcards/flashcards.schema'
import type { Skill } from '../flashcard/directions'
import type { CardFilter } from '../flashcard/filter'
import {
  ageInSeconds,
  createUnsentAnswers,
  type UnsentAnswer,
} from '../flashcard/unsent-answers'
import type { BackupLists } from '../transfer/backup'
import { getKey } from '../dictionary/dictionary'
import { assign } from 'radashi'

/** Trying again helps only after `failed`; a removed card (404) does not come back. */
const failureStatus = (httpStatus: unknown) =>
  [400, 404, 409, 422].includes(Number(httpStatus)) ? 'conflict' : 'failed'

const unsent = createUnsentAnswers(() => localStorage)

/** Answers are sent one after the other, also when the review is left and opened again. */
let sending: Promise<unknown> = Promise.resolve()
function inTurn<T>(send: () => Promise<T>): Promise<T> {
  const result = sending.then(send)
  sending = result.catch(() => {})
  return result
}

async function sendAnswer(answer: UnsentAnswer) {
  const { flashcardId, ratings } = answer
  const { data, error } = await client.api
    .flashcards({ id: flashcardId })
    .reviews.post({ ratings, secondsAgo: ageInSeconds(answer, Date.now()) })
  const status = error ? failureStatus(error.status) : 'saved'
  const isUndecided = error?.status === 404 && unsent.mayBelongToOther(answer)
  if (status !== 'failed' && !isUndecided) unsent.forget(answer)
  return { status, data, error } as const
}

/** The next answer would fail too: there is no connection, or nobody is signed in. */
const isCutOff = (error: { status: unknown; value?: unknown } | null) =>
  !!error && (error.value instanceof Error || error.status === 401)

export class FlashcardsApi {
  static async createFlashcard(
    phrase: PhraseDto.Output.Get,
    tagNames?: string[],
    /** Instead of those for new words; none excludes it from review. */
    skills?: Skill[],
  ) {
    const phraseKey = getKey(phrase.charText, phrase.pinyinText)
    let phrasesIds = await LocalDictionaryApi.phrasesIdsByKeys([phraseKey])

    const phraseExists = phrasesIds?.length > 0
    if (!phraseExists) {
      const phraseForInsert = assign(phrase, {
        definitions: phrase.definitions ?? [],
        segments:
          phrase.segments?.map((segment) =>
            assign(segment, {
              definitions: segment.definitions ?? [],
            }),
          ) ?? [],
      }) satisfies Parameters<typeof LocalDictionaryApi.addPhrases>[0][number]
      phrasesIds = (
        await LocalDictionaryApi.addPhrases([phraseForInsert])
      ).filter((p) => p.key === phraseKey)
    }

    let phraseId = phrasesIds?.[0]?.id
    if (phrasesIds.length === 0) return null

    let { data, error } = await client.api.flashcards.post({
      phraseId,
      tagNames,
      skills,
    })
    LocalDictionaryApi.forgetSearches()
    data = errorHandler(null, data, error)
    return data
  }

  /** Adds words of the dictionary, in this order. Returns how many were new, or null. */
  static async createMany(
    phraseIds: number[],
    tagNames: string[] = [],
  ): Promise<number | null> {
    const { data, error } = await client.api.flashcards.many.post({
      phraseIds,
      tagNames,
    })
    LocalDictionaryApi.forgetSearches()
    return errorHandler<number | null>(null, data?.count, error)
  }

  /** A page of the library, newest first by default. Null if it could not be loaded. */
  static async getFlashcards(query: FlashcardDto.Input.Query = {}) {
    let { data, error } = await client.api.flashcards.get({ query })
    data = errorHandler(null, data, error)
    return data
  }

  /** The words that fit, for a file. Null if it failed. */
  static async getExport(cards: FlashcardDto.Input.Export = {}) {
    const { data, error } = await client.api.flashcards.export.post(cards)
    return errorHandler(null, data, error)
  }

  /** The words that fit, for AI to choose tags. Null if it failed. */
  static async getForTagging(cards: FlashcardDto.Input.Cards) {
    const { data, error } =
      await client.api.flashcards['for-tagging'].post(cards)
    return errorHandler(null, data, error)
  }

  /** All words that fit, in order. Null if it failed. */
  static async getIds(
    query: FlashcardDto.Input.IdsQuery,
  ): Promise<number[] | null> {
    const { data, error } = await client.api.flashcards.many.ids.get({ query })
    return errorHandler<number[] | null>(null, data, error)
  }

  /** What selected words have in common and could lose. Null if it failed. */
  static async getSelection(ids: number[]): Promise<SelectionDto | null> {
    const { data, error } = await client.api.flashcards.many.summary.post({
      ids,
    })
    return errorHandler<SelectionDto | null>(null, data, error)
  }

  /** Returns the ids of the words that changed, or null if it failed. */
  static async setTagOfMany(
    ids: number[],
    tagId: number,
    isOn: boolean,
  ): Promise<number[] | null> {
    const { data, error } = await client.api.flashcards.many.tag.put({
      ids,
      tagId,
      isOn,
    })
    return errorHandler<number[] | null>(null, data?.changed, error)
  }

  /** The same for a word list or section. */
  static async setListOfMany(
    ids: number[],
    listId: number,
    isOn: boolean,
  ): Promise<number[] | null> {
    const { data, error } = await client.api.flashcards.many.list.put({
      ids,
      listId,
      isOn,
    })
    return errorHandler<number[] | null>(null, data?.changed, error)
  }

  /** Makes words new again and deletes their history. Returns how many, or null. */
  static async resetMany(ids: number[]): Promise<number | null> {
    const { data, error } = await client.api.flashcards.many.reset.post({ ids })
    if (!error) unsent.forgetCards(ids)
    return errorHandler<number | null>(null, data?.count, error)
  }

  /** Deletes cards with their history. Returns how many were left to delete, or null. */
  static async removeMany(ids: number[]): Promise<number | null> {
    const { data, error } = await client.api.flashcards.many.remove.post({
      ids,
    })
    LocalDictionaryApi.forgetSearches()
    if (!error) unsent.forgetCards(ids)
    return errorHandler<number | null>(null, data?.count, error)
  }

  /** What the server has stored for this user. Null if it failed. */
  static async getBackup() {
    const { data, error } = await client.api.flashcards.backup.get()
    return errorHandler(null, data, error)
  }

  /**
   * Adds the parts of a backup one after the other and stops at the first that fails.
   * Loading the same again then continues, because nothing is added twice.
   */
  static async loadBackup(
    parts: Partial<BackupLists>[],
    onProgress: (share: number) => void = () => {},
  ) {
    // answers that wait here are newer than the backup
    await FlashcardsApi.sendUnsent()
    const counts = {
      added: 0,
      updated: 0,
      texts: 0,
      noRoom: 0,
      lists: 0,
      fullLists: 0,
      sentences: 0,
      noRoomSentences: 0,
      damaged: 0,
    }
    let isComplete = true
    for (const [index, part] of parts.entries()) {
      const { data, error } = await client.api.flashcards.backup.post(part)
      const saved = errorHandler(null, data, error)
      if (!saved) {
        isComplete = false
        break
      }
      for (const name of Object.keys(counts) as (keyof typeof counts)[])
        counts[name] += saved[name]
      onProgress((index + 1) / parts.length)
    }
    LocalDictionaryApi.forgetSearches()
    return { ...counts, isComplete }
  }

  /** Without a limit all of them, as a review session needs. Null if it failed. */
  static async getScheduledFlashcards(
    dueInDays = 2,
    options?: CardFilter & {
      phraseQuery?: string
      offset?: number
      limit?: number
      intervals?: boolean
    },
  ) {
    let { data, error } = await client.api.flashcards.scheduled.get({
      query: {
        dueInDays,
        ...options,
      },
    })
    data = errorHandler(null, data, error)
    return data
  }

  /** Words for extra practice, most forgotten first. Null if it failed. */
  static async getPractice(query: FlashcardDto.Input.PracticeQuery) {
    const { data, error } = await client.api.flashcards.practice.get({ query })
    return errorHandler<FlashcardDto.Output.PracticePage | null>(
      null,
      data,
      error,
    )
  }

  /** For new words and the questions of practice; none if it failed, as the words can do without. */
  static async getIntroductions(input: FlashcardDto.Input.Introductions) {
    const { data, error } =
      await client.api.flashcards.introductions.post(input)
    return errorHandler<FlashcardDto.Output.Introductions>([], data, error)
  }

  /** Words to ask before they are due; none if it failed. */
  static async getWellKnown(query: FlashcardDto.Input.WellKnownQuery) {
    const { data, error } = await client.api.flashcards['well-known'].get({
      query,
    })
    return errorHandler<FlashcardDto.Output.WellKnown>([], data, error)
  }

  /** Words for a round of mixed practice. Null if it failed. */
  static async getMixedPractice(input: MixedPracticeInput) {
    const { data, error } =
      await client.api.flashcards['mixed-practice'].post(input)
    return errorHandler<MixedPracticeDto | null>(null, data, error)
  }

  /**
   * `conflict` means that the answer was already saved, for example when only the
   * response got lost, or that the card was changed or removed on another device.
   * A `failed` answer is kept for `sendUnsent`, unless the same is answered again.
   */
  static async review(
    flashcardId: number,
    ratings: FlashcardDirectionsDto.Input.Review[],
  ): Promise<{
    status: 'saved' | 'conflict' | 'failed'
    flashcard: FlashcardDto.Output.Get | null
  }> {
    const answer = { flashcardId, ratings, at: Date.now() }
    unsent.keep(answer)
    const { status, data, error } = await inTurn(() => sendAnswer(answer))
    if (error) errorHandler(null, null, error)
    return { status, flashcard: data }
  }

  /**
   * Sends the answers that could not be saved earlier. Says nothing if it fails: they
   * stay for the next time. One that the server cannot save does not hold up the others.
   */
  static async sendUnsent(): Promise<void> {
    const answers = unsent.all()
    if (!answers.length) return
    await inTurn(async () => {
      for (const answer of answers) {
        if (!unsent.has(answer)) continue
        const { error } = await sendAnswer(answer)
        if (isCutOff(error)) return
      }
    })
  }

  /** `conflict` means that the answer can no longer be undone. */
  static async undoReview(
    flashcardId: number,
    answers: FlashcardDirectionsDto.Input.Undo[],
  ): Promise<'undone' | 'conflict' | 'failed'> {
    const { error } = await client.api
      .flashcards({ id: flashcardId })
      .reviews.undo.post({ answers })
    if (!error) return 'undone'
    errorHandler(null, null, error)
    return failureStatus(error.status)
  }

  /** Makes the word new again and deletes its review history. */
  static async reset(flashcardId: number) {
    let { data, error } = await client.api
      .flashcards({ id: flashcardId })
      .reset.post()
    if (!error) unsent.forgetCards([flashcardId])
    data = errorHandler(null, data, error)
    return data
  }

  /**
   * Saves the user's note, or removes it for null. Not saved if it is no longer `before`
   * because of another device; the answer then has the other note. Null if it failed.
   */
  static async saveNote(
    flashcardId: number,
    before: string | null,
    note: string | null,
  ) {
    const { data, error } = await client.api
      .flashcards({ id: flashcardId })
      .note.put({ before, note })
    return errorHandler(null, data, error)
  }

  /** Turns on exactly these skills; none excludes the word from review. Null if it failed. */
  static async setSkills(flashcardId: number, skills: Skill[]) {
    const { data, error } = await client.api
      .flashcards({ id: flashcardId })
      .skills.put({ skills })
    return errorHandler<FlashcardDto.Output.Get | null>(null, data, error)
  }

  /** The same for many words. Returns how many, or null if it failed. */
  static async setSkillsOfMany(ids: number[], skills: Skill[]) {
    const { data, error } = await client.api.flashcards.many.skills.put({
      ids,
      skills,
    })
    return errorHandler<number | null>(null, data?.count, error)
  }

  /** Deletes the card with its history. True if it is gone, even if it was before. */
  static async remove(flashcardId: number): Promise<boolean> {
    const { error } = await client.api.flashcards({ id: flashcardId }).delete()
    LocalDictionaryApi.forgetSearches()
    if (!error || error.status === 404) {
      unsent.forgetCards([flashcardId])
      return true
    }
    errorHandler(null, null, error)
    return false
  }

  static async assignTags(flashcardId: number, tagIds: number[]) {
    let { data, error } = await client.api
      .flashcards({ id: flashcardId })
      .tags.post({ tagIds })
    data = errorHandler(null, data, error)
    return data
  }

  static async removeTags(flashcardId: number, tagIds: number[]) {
    let { data, error } = await client.api
      .flashcards({ id: flashcardId })
      .tags.delete({ tagIds })
    data = errorHandler(null, data, error)
    return data
  }
}
