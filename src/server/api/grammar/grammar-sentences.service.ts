import { joinWords, readWords } from '@/lib/grammar/grammar'
import { MAX_OWN_SENTENCES } from '@/lib/grammar/own-sentences'
import type { BackupGrammarSentence } from '@/lib/transfer/backup'
import db, { type DbExecutor } from '@/server/db/connection'
import { grammarSentencesTable } from '@/server/db/schema'
import { and, count, eq } from 'drizzle-orm'
import type { GrammarDto } from './grammar.schema'

const table = grammarSentencesTable
type Row = typeof table.$inferSelect

const describe = ({ pointId, marked, en, gap }: Row): GrammarDto.Sentence => ({
  point: pointId,
  marked,
  en,
  ...(gap && { gap }),
})

/** The sentences that AI wrote for grammar points with the words of a user. */
export abstract class GrammarSentencesService {
  private static rows(userId: string) {
    return db
      .select()
      .from(table)
      .where(eq(table.userId, userId))
      .orderBy(table.id)
      .all()
  }

  static all(userId: string): GrammarDto.SavedSentence[] {
    return GrammarSentencesService.rows(userId).map((row) => ({
      ...describe(row),
      id: row.id,
    }))
  }

  /** For the backup. */
  static contents(userId: string): BackupGrammarSentence[] {
    return GrammarSentencesService.rows(userId).map((row) => ({
      ...describe(row),
      createdAt: row.createdAt,
    }))
  }

  /** Returns those that were added. */
  static add(
    sentences: GrammarDto.Sentence[],
    userId: string,
  ): GrammarDto.SavedSentence[] {
    const createdAt = new Date()
    return db.transaction((tx) =>
      sentences.flatMap((sentence) => {
        const result = GrammarSentencesService.insert(
          { ...sentence, createdAt },
          userId,
          tx,
        )
        return typeof result === 'number' ? { ...sentence, id: result } : []
      }),
    )
  }

  /** The new id, or why there is none. */
  static insert(
    { point: pointId, marked, en, gap, createdAt }: BackupGrammarSentence,
    userId: string,
    tx: DbExecutor,
  ): number | 'present' | 'full' {
    const zh = joinWords(readWords(marked))
    const ofPoint = and(eq(table.userId, userId), eq(table.pointId, pointId))
    const present = tx
      .select({ id: table.id })
      .from(table)
      .where(and(ofPoint, eq(table.zh, zh)))
      .get()
    if (present) return 'present'
    const { amount } = tx
      .select({ amount: count() })
      .from(table)
      .where(ofPoint)
      .get()!
    if (amount >= MAX_OWN_SENTENCES) return 'full'
    return tx
      .insert(table)
      .values({ userId, pointId, zh, marked, en, gap, createdAt })
      .returning({ id: table.id })
      .get().id
  }

  static remove(id: number, userId: string): boolean {
    const removed = db
      .delete(table)
      .where(and(eq(table.id, id), eq(table.userId, userId)))
      .returning({ id: table.id })
      .all()
    return removed.length > 0
  }
}
