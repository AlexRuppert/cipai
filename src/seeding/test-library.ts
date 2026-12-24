import { SKILLS } from '@/lib/flashcard/directions'
import { getKey } from '@/lib/dictionary/dictionary'
import { findUserId, setupAccount } from '@/server/admin/management'
import { PhraseMaintenance } from '@/server/api/dictionary/phrases/phraseMaintenance'
import { PhrasesService } from '@/server/api/dictionary/phrases/phrases.service'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import { FlashcardsService } from '@/server/api/flashcards/flashcards.service'
import { FsrsService } from '@/server/api/fsrs/fsrs.service'
import { TagsService } from '@/server/api/tags/tags.service'
import db from '@/server/db/connection'
import {
  flashcardsTable,
  knownPhrasesTable,
  readerTextsTable,
  skippedPhrasesTable,
  tagsTable,
  user,
  userSettingsTable,
  type CardDirection,
} from '@/server/db/schema'
import { and, eq } from 'drizzle-orm'
import { seedTags } from './tags'
import {
  AI_PHRASES,
  HISTORIES,
  WORD_LISTS,
  type History,
  type Rating,
} from './test-library-data'

const DAY_MS = 86_400_000
/** About how long the app takes to ask a missed answer again. */
const RETRY_AFTER_MS = 3 * 60_000

const splitWords = (words: string) => words.trim().split(/\s+/)

export const testWords = WORD_LISTS.flatMap(({ tags, words }) =>
  words
    .trim()
    .split('\n')
    .map((line) => {
      const [charText, pinyinText, ...meaning] = line.trim().split(' ')
      return {
        charText,
        pinyinText,
        definitions: [meaning.join(' ')],
        tags,
        key: getKey(charText, pinyinText),
      }
    }),
)

const aiPhrases: PhraseDto.Input.Post[] = AI_PHRASES.map(
  ({ charText, pinyinText, definitions, example, segments }) => ({
    charText,
    pinyinText,
    definitions,
    example,
    source: 'LLM',
    segments: splitWords(segments).map((part, order) => {
      const word = testWords.find((item) => item.charText === part)
      if (!word) throw new Error(`${part} is not in the word lists.`)
      const { pinyinText, definitions } = word
      return { charText: part, pinyinText, definitions, order, pos: 'unknown' }
    }),
  }),
)

const historyOf = new Map(
  Object.values(HISTORIES).flatMap((history) =>
    splitWords(history.words).map(
      (word, index) => [word, { history, index }] as const,
    ),
  ),
)

/** For a database without the dictionary, such as in tests. */
export const addTestWords = () =>
  PhrasesService.addPhrases(
    testWords.map(({ charText, pinyinText, definitions }) => ({
      charText,
      pinyinText,
      definitions,
    })),
  )

/** The account named by TEST_USERNAME is the only one that may be overwritten. */
export function isTestAccount(userId: string): boolean {
  const username = process.env.TEST_USERNAME?.toLowerCase()
  if (!username) return false
  const account = db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.id, userId), eq(user.username, username)))
    .get()
  return account !== undefined
}

/** Returns the id of the test account, and creates it if it is missing. */
export async function ensureTestAccount(): Promise<string> {
  const username = process.env.TEST_USERNAME?.toLowerCase()
  if (!username) throw new Error('TEST_USERNAME is not set.')
  if (!(await db.$count(user, eq(user.username, username)))) {
    const password = process.env.TEST_PASSWORD
    if (!password) throw new Error('TEST_PASSWORD is not set.')
    await setupAccount(username, password)
  }
  return findUserId(username)
}

/** Repeats the reviews of one card, as if they had happened on the days they name. */
function replayReviews(
  flashcardId: number,
  userId: string,
  { history, index }: { history: History; index: number },
  now: Date,
) {
  const reps = new Map<CardDirection, number>()
  const review = (
    answers: { direction: CardDirection; rating: Rating }[],
    at: Date,
  ) => {
    const ratings = answers.map((answer) => ({
      ...answer,
      reps: reps.get(answer.direction) ?? 0,
    }))
    const result = FlashcardsService.review(flashcardId, ratings, userId, at)
    if (result !== 'saved') throw new Error(`A test review failed: ${result}`)
    for (const { direction, reps: before } of ratings) {
      reps.set(direction, before + 1)
    }
  }

  for (const step of history.reviews) {
    const at = reviewedAt(step.daysAgo, history, index, now)
    const answers = SKILLS.flatMap(({ name, directions }) => {
      const ratings = step[name]
      if (!ratings) return []
      return directions.map((direction, i) => ({
        direction,
        rating: Array.isArray(ratings) ? ratings[i] : ratings,
      }))
    })
    review(answers, at)

    const missed = answers.filter(({ rating }) => rating === 'again')
    const retryAt = new Date(at.getTime() + RETRY_AFTER_MS)
    if (missed.length && retryAt <= now) {
      review(
        missed.map(({ direction }) => ({ direction, rating: 'good' })),
        retryAt,
      )
    }
  }
}

const reviewedAt = (
  daysAgo: number,
  history: History,
  index: number,
  now: Date,
) => new Date(now.getTime() - (daysAgo + index * history.spread) * DAY_MS)

/**
 * Deletes all flashcards, tags and settings of a user and creates the test library in
 * their place. Its reviews are dated relative to now, so the result is the same every
 * time. All or nothing. Callers must make sure that it is the test account.
 */
export async function restoreTestLibrary(userId: string) {
  // the parts of the AI phrases come from the dictionary, so check that first
  const words = await findPhrases(testWords.map(({ key }) => key))
  await PhrasesService.addPhrases(aiPhrases)
  const ai = AI_PHRASES.map(({ charText, pinyinText, tags }) => ({
    charText,
    tags,
    key: getKey(charText, pinyinText),
  }))
  const phraseIds = new Map([
    ...words,
    ...(await findPhrases(ai.map(({ key }) => key))),
  ])
  const now = new Date()

  return db.transaction((tx) => {
    tx.delete(flashcardsTable).where(eq(flashcardsTable.userId, userId)).run()
    tx.delete(tagsTable).where(eq(tagsTable.userId, userId)).run()
    tx.delete(knownPhrasesTable)
      .where(eq(knownPhrasesTable.userId, userId))
      .run()
    tx.delete(readerTextsTable).where(eq(readerTextsTable.userId, userId)).run()
    tx.delete(skippedPhrasesTable)
      .where(eq(skippedPhrasesTable.userId, userId))
      .run()
    tx.delete(userSettingsTable)
      .where(eq(userSettingsTable.userId, userId))
      .run()

    const tags = tx
      .insert(tagsTable)
      .values(seedTags.map((tag) => ({ ...tag, userId })))
      .returning({ id: tagsTable.id, name: tagsTable.name })
      .all()
    const tagIds = new Map(tags.map(({ id, name }) => [name, id]))

    const cards = [...testWords, ...ai]
    for (const [position, card] of cards.entries()) {
      const past = historyOf.get(card.charText)
      const createdAt = past
        ? reviewedAt(
            past.history.reviews[0].daysAgo,
            past.history,
            past.index,
            now,
          )
        : new Date(now.getTime() - position * 1000)
      const flashcard = tx
        .insert(flashcardsTable)
        .values({
          phraseId: phraseIds.get(card.key)!,
          userId,
          createdAt,
          updatedAt: createdAt,
        })
        .returning({ id: flashcardsTable.id })
        .get()
      FsrsService.create(flashcard.id, tx)
      TagsService.linkTags(
        flashcard.id,
        [...card.tags, ...(past?.history.tags ?? [])].map((name) => {
          const id = tagIds.get(name)
          if (id === undefined) throw new Error(`Unknown test tag ${name}.`)
          return id
        }),
        tx,
      )
      if (past) replayReviews(flashcard.id, userId, past, now)
    }
    PhraseMaintenance.removeUnusedRetired(tx)
    return { flashcards: cards.length, tags: tags.length }
  })
}

async function findPhrases(keys: string[]) {
  const phrases = await db.query.phrasesTable.findMany({
    where: { key: { in: keys } },
    columns: { id: true, key: true },
  })
  const ids = new Map(phrases.map(({ id, key }) => [key, id]))
  const missing = keys.filter((key) => !ids.has(key))
  if (missing.length) {
    throw new Error(
      `Not in the dictionary: ${missing.join(', ')}. Run "bun run db:init" first, or "bun run cli repair pinyin" for an older dictionary.`,
    )
  }
  return ids
}
