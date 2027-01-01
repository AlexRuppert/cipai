import type { MixUps } from '@/lib/mix-ups/mix-ups'
import { isEmptyItem, toMixUps } from '@/lib/training/items'
import db, { type DbExecutor } from '@/server/db/connection'
import { trainingItemsTable } from '@/server/db/schema'
import { and, eq, getColumns } from 'drizzle-orm'
import { omit } from 'radashi'
import type { TrainingDto } from './training.schema'

const table = trainingItemsTable

/** Results and choices of the trainings, which have no schedule. */
export abstract class TrainingService {
  static all(userId: string): TrainingDto.Item[] {
    return db
      .select(omit(getColumns(table), ['userId']))
      .from(table)
      .where(eq(table.userId, userId))
      .orderBy(table.training, table.item)
      .all() as TrainingDto.Item[]
  }

  static mixUps(userId: string): MixUps {
    const items = db
      .select(omit(getColumns(table), ['userId']))
      .from(table)
      .where(and(eq(table.userId, userId), eq(table.training, 'mix-ups')))
      .all() as TrainingDto.Item[]
    return toMixUps(items)
  }

  /** The keys of the words marked as hard in a round for walking. */
  static hardWords(userId: string): Set<string> {
    const rows = db
      .select({ item: table.item })
      .from(table)
      .where(
        and(
          eq(table.userId, userId),
          eq(table.training, 'walking'),
          eq(table.isSoon, true),
        ),
      )
      .all()
    return new Set(rows.map(({ item }) => item))
  }

  /** Replaces what is known about these items, so that sending the same twice is harmless. */
  static save(items: TrainingDto.Item[], userId: string) {
    db.transaction((tx) => {
      for (const item of items) {
        const { answers, isSoon, isLeftOut } = item
        if (isEmptyItem(item))
          tx.delete(table)
            .where(
              and(
                eq(table.userId, userId),
                eq(table.training, item.training),
                eq(table.item, item.item),
              ),
            )
            .run()
        else
          tx.insert(table)
            .values({ ...item, userId })
            .onConflictDoUpdate({
              target: [table.userId, table.training, table.item],
              set: { answers, isSoon, isLeftOut },
            })
            .run()
      }
    })
  }

  /** From a backup: what the app knows about an item counts more. */
  static restore(item: TrainingDto.Item, userId: string, tx: DbExecutor) {
    if (isEmptyItem(item)) return
    tx.insert(table)
      .values({ ...item, userId })
      .onConflictDoNothing()
      .run()
  }
}
