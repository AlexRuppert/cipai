import { MAX_SAVED_TEXTS } from '@/lib/reader/saved-text'
import db from '@/server/db/connection'
import { readerTextsTable } from '@/server/db/schema'
import { and, desc, eq } from 'drizzle-orm'
import type { ReaderDto } from './reader.schema'

const columns = {
  id: readerTextsTable.id,
  content: readerTextsTable.content,
  updatedAt: readerTextsTable.updatedAt,
}

const isOwn = (id: number, userId: string) =>
  and(eq(readerTextsTable.id, id), eq(readerTextsTable.userId, userId))

/** The texts that a user keeps to read. */
export abstract class ReaderTextsService {
  /** The last added or changed first. */
  static all(userId: string): ReaderDto.SavedText[] {
    return db
      .select(columns)
      .from(readerTextsTable)
      .where(eq(readerTextsTable.userId, userId))
      .orderBy(desc(readerTextsTable.updatedAt), desc(readerTextsTable.id))
      .all()
  }

  /** The same text again is not a second one. Undefined if there is no room. */
  static create(
    content: string,
    userId: string,
  ): ReaderDto.SavedText | undefined {
    return db.transaction((tx) => {
      const texts = ReaderTextsService.all(userId)
      const same = texts.find((text) => text.content === content)
      if (same) return same
      if (texts.length >= MAX_SAVED_TEXTS) return undefined
      return tx
        .insert(readerTextsTable)
        .values({ userId, content, updatedAt: new Date() })
        .returning(columns)
        .get()
    })
  }

  static update(
    id: number,
    content: string,
    userId: string,
  ): ReaderDto.SavedText | undefined {
    return db
      .update(readerTextsTable)
      .set({ content, updatedAt: new Date() })
      .where(isOwn(id, userId))
      .returning(columns)
      .get()
  }

  static delete(id: number, userId: string): boolean {
    const removed = db
      .delete(readerTextsTable)
      .where(isOwn(id, userId))
      .returning({ id: readerTextsTable.id })
      .all()
    return removed.length > 0
  }
}
