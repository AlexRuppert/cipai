import db, { type DbExecutor } from '@/server/db/connection'
import { grammarStatesTable } from '@/server/db/schema'
import { and, eq } from 'drizzle-orm'
import type { GrammarDto } from './grammar.schema'

export abstract class GrammarService {
  static states(userId: string): GrammarDto.PointState[] {
    return db
      .select({
        id: grammarStatesTable.pointId,
        state: grammarStatesTable.state,
      })
      .from(grammarStatesTable)
      .where(eq(grammarStatesTable.userId, userId))
      .orderBy(grammarStatesTable.pointId)
      .all()
  }

  static change(changes: GrammarDto.Changes, userId: string) {
    db.transaction((tx) => {
      for (const { id: pointId, state } of changes) {
        if (state)
          tx.insert(grammarStatesTable)
            .values({ userId, pointId, state })
            .onConflictDoUpdate({
              target: [grammarStatesTable.userId, grammarStatesTable.pointId],
              set: { state },
            })
            .run()
        else
          tx.delete(grammarStatesTable)
            .where(
              and(
                eq(grammarStatesTable.userId, userId),
                eq(grammarStatesTable.pointId, pointId),
              ),
            )
            .run()
      }
    })
  }

  /** From a backup: what the user said in the app counts more. */
  static restore(
    { id: pointId, state }: GrammarDto.PointState,
    userId: string,
    tx: DbExecutor,
  ) {
    tx.insert(grammarStatesTable)
      .values({ userId, pointId, state })
      .onConflictDoNothing()
      .run()
  }
}
