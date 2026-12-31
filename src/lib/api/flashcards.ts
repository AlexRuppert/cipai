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
import { offlineCards } from '@/stores/offline-cards'
import {
  ageInSeconds,
  createUnsentAnswers,
  isSame,
  type UnsentAnswer,
} from '../flashcard/unsent-answers'
import type { BackupLists } from '../transfer/backup'
import type { DueCards } from '../flashcard/offline-cards'
import { patiently } from '../patience'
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

/** What the server may be saving right now, which is too late to take back. */
let beingSent: UnsentAnswer | null = null

async function sendAnswer(answer: UnsentAnswer) {
  const { flashcardId, ratings } = answer
  beingSent = answer
  const { data, error } = await client.api
    .flashcards({ id: flashcardId })
    .reviews.post({ ratings, secondsAgo: ageInSeconds(answer, Date.now()) })
  const status = error ? failureStatus(error.status) : 'saved'
  beingSent = null
  const isUndecided = error?.status === 404 && unsent.mayBelongToOther(answer)
  if (status !== 'failed' && !isUndecided) unsent.forget(answer)
  if (data) offlineCards.update(data)
  else if (status === 'conflict') offlineCards.forget(flashcardId)
  return { status, data, error } as const
}

/** With those before it to the same word, which the server has to know first. */
async function sendInOrder(answer: UnsentAnswer) {
  for (const older of unsent.all()) {
    if (isSame(older, answer)) break
    if (older.flashcardId !== answer.flashcardId) continue
    const result = await sendAnswer(older)
    if (result.status === 'failed') return result
  }
  return sendAnswer(answer)
}

type RequestError = { status: unknown; value?: unknown } | null
const hasNoConnection = (error: RequestError) => error?.value instanceof Error
/** The next answer would fail too: there is no connection, or nobody is signed in. */
const isCutOff = (error: RequestError) =>
  hasNoConnection(error) || error?.status === 401

/** Words whose schedule changed otherwise: what waits here about them is no longer true. */
function forgetCards(ids: number[]) {
  unsent.forgetCards(ids)
  for (const id of ids) offlineCards.forget(id)
}

/** Enough for some of the longest sessions. */
const MAX_FOR_LATER = 100
/** Also what the end of a session offers. */
const DAYS_FOR_LATER = 2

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
    if (!error) forgetCards(ids)
    return errorHandler<number | null>(null, data?.count, error)
  }

  /** Deletes cards with their history. Returns how many were left to delete, or null. */
  static async removeMany(ids: number[]): Promise<number | null> {
    const { data, error } = await client.api.flashcards.many.remove.post({
      ids,
    })
    LocalDictionaryApi.forgetSearches()
    if (!error) forgetCards(ids)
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

  /**
   * What is due. Without a connection, or with a weak one, what this device kept for that; its
   * own answers count there already. Null if it failed.
   */
  static async getDue(
    dueInDays: number,
    only?: CardFilter & { phraseQuery?: string },
  ): Promise<(DueCards & { isOffline: boolean }) | null> {
    const kept = only ? null : offlineCards.get()
    const request = client.api.flashcards.scheduled.get({
      query: { dueInDays, ...only },
    })
    const answer = await (kept ? patiently(request) : request)
    if (kept && (!answer || hasNoConnection(answer.error)))
      return { ...kept, isOffline: true }
    const due = errorHandler(null, answer?.data, answer?.error)
    return due && { ...due, introductions: [], isOffline: false }
  }

  /** What to keep for a session without a connection. Null, without a word, if it failed. */
  static async getDueForLater() {
    const { data } = await client.api.flashcards.scheduled.get({
      query: { dueInDays: DAYS_FOR_LATER, limit: MAX_FOR_LATER },
    })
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
   * A `failed` answer is kept for `sendUnsent`, unless the same is answered again. One that is
   * `waiting` is kept too, but there is no connection, so asking again would not help.
   */
  static async review(
    flashcardId: number,
    ratings: FlashcardDirectionsDto.Input.Review[],
  ): Promise<{
    status: 'saved' | 'conflict' | 'failed' | 'waiting'
    flashcard: FlashcardDto.Output.Get | null
  }> {
    const answer = { flashcardId, ratings, at: Date.now() }
    unsent.keep(answer)
    const result = await patiently(inTurn(() => sendInOrder(answer)))
    if (!result || hasNoConnection(result.error)) {
      offlineCards.answer(flashcardId, ratings)
      return { status: 'waiting', flashcard: null }
    }
    const { status, data, error } = result
    if (error) errorHandler(null, null, error)
    return { status, flashcard: data }
  }

  /**
   * Takes back an answer that waits for the connection. `card` is as it was before. False if
   * the server may have it by now.
   */
  static takeBackWaiting(
    card: FlashcardDto.Output.Get,
    ratings: FlashcardDirectionsDto.Input.Review[],
  ): boolean {
    const answer = unsent
      .all()
      .findLast(
        ({ flashcardId, ratings: [first] }) =>
          flashcardId === card.id &&
          first?.direction === ratings[0]?.direction &&
          first?.reps === ratings[0]?.reps,
      )
    if (!answer || (beingSent && isSame(answer, beingSent))) return false
    unsent.forget(answer)
    offlineCards.update(card)
    return true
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
    offlineCards.forget(flashcardId)
    if (!error) return 'undone'
    errorHandler(null, null, error)
    return failureStatus(error.status)
  }

  /** Makes the word new again and deletes its review history. */
  static async reset(flashcardId: number) {
    let { data, error } = await client.api
      .flashcards({ id: flashcardId })
      .reset.post()
    if (!error) forgetCards([flashcardId])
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
    if (data) offlineCards.update(data)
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
      forgetCards([flashcardId])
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
