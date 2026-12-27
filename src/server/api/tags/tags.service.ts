import { getColumns } from 'drizzle-orm'
import { and, eq, inArray, ne } from 'drizzle-orm/sqlite-core/expressions'

import db, { type DbExecutor } from '../../db/connection'
import { contains } from '../../db/contains'
import { listed } from '../../db/listed'
import {
  flashcardsTable,
  flashcardsToTagsTable,
  tagsTable,
} from '../../db/schema'
import { stripToSchema } from '../response'
import { TagDto } from './tags.schema'
import { cluster, pick, unique } from 'radashi'
import { mapProp } from '../collection'
import type { FindManyWhere } from '@/server/db/query-types'

export abstract class TagsService {
  static mapDbToDtoTag(tagRow: TagDto.Row.Select): TagDto.Output.Get {
    return stripToSchema(TagDto.output.get, tagRow)
  }
  static mapDbArrayToDtoTag(tagRows: TagDto.Row.Select[]): TagDto.Output.Get[] {
    return tagRows.map(TagsService.mapDbToDtoTag)
  }
  static async all(
    query: TagDto.Input.Query,
    userId: string,
  ): Promise<TagDto.Output.Get[]> {
    const { name } = query
    let whereClause: FindManyWhere<typeof db.query.tagsTable> = { userId }
    if (name?.length) {
      whereClause.RAW = (table) => contains(table.name, name)
    }

    const tags = await db.query.tagsTable.findMany({
      where: whereClause,
    })
    return TagsService.mapDbArrayToDtoTag(tags)
  }
  static async get(
    id: number,
    userId: string,
  ): Promise<TagDto.Output.Get | undefined> {
    const tag = await db.query.tagsTable.findFirst({
      where: { id, userId },
    })
    return tag ? TagsService.mapDbToDtoTag(tag) : undefined
  }
  static async getByNames(
    names: string[],
    userId: string,
  ): Promise<TagDto.Output.Get[]> {
    const tags = await db.query.tagsTable.findMany({
      where: { userId, name: { in: names } },
    })
    return TagsService.mapDbArrayToDtoTag(tags)
  }

  static async create(
    tag: TagDto.Input.Post,
    userId: string,
  ): Promise<TagDto.Output.Get | undefined> {
    const existingTags = await TagsService.createMultiple([tag], userId)
    return existingTags?.[0]
  }

  static async createMultiple(
    tagItems: TagDto.Input.Post[],
    userId: string,
  ): Promise<TagDto.Output.Get[] | undefined> {
    if (!tagItems.length) return []

    const tagValues: TagDto.Row.Create[] = tagItems.map((tag) => ({
      ...tag,
      userId,
    }))

    await db.insert(tagsTable).values(tagValues).onConflictDoNothing()
    const existingTags = await TagsService.getByNames(
      mapProp(tagItems, 'name'),
      userId,
    )
    return existingTags
  }

  static async update(
    id: number,
    tag: TagDto.Input.Put,
    userId: string,
  ): Promise<TagDto.Output.Get | undefined> {
    const changes = pick(tag, ['name', 'color', 'emoji'])
    if (!Object.keys(changes).length) return TagsService.get(id, userId)

    await db
      .update(tagsTable)
      .set(changes)
      .where(and(eq(tagsTable.id, id), eq(tagsTable.userId, userId)))
    return TagsService.get(id, userId)
  }

  /** Returns the cards that had the tag, which `assignToCards` needs to undo it. */
  static delete(
    id: number,
    userId: string,
  ): { flashcardIds: number[] } | undefined {
    const isTag = and(eq(tagsTable.id, id), eq(tagsTable.userId, userId))
    return db.transaction((tx) => {
      if (!tx.select().from(tagsTable).where(isTag).get()) return undefined
      const links = tx
        .delete(flashcardsToTagsTable)
        .where(eq(flashcardsToTagsTable.tagId, id))
        .returning({ flashcardId: flashcardsToTagsTable.flashcardId })
        .all()
      tx.delete(tagsTable).where(isTag).run()
      return { flashcardIds: mapProp(links, 'flashcardId') }
    })
  }

  /**
   * Adds tags to those of the cards that are the user's own. A tag that does not exist is
   * created; one with the same name is used as it is. Also brings deleted tags back.
   */
  static assignToCards({ tags }: TagDto.Input.Assign, userId: string): void {
    db.transaction((tx) => {
      const own = new Set(
        tx
          .select({ id: flashcardsTable.id })
          .from(flashcardsTable)
          .where(eq(flashcardsTable.userId, userId))
          .all()
          .map(({ id }) => id),
      )
      for (const { flashcardIds, ...tag } of tags) {
        tx.insert(tagsTable)
          .values({ ...tag, userId })
          .onConflictDoNothing()
          .run()
        const { id: tagId } = tx
          .select({ id: tagsTable.id })
          .from(tagsTable)
          .where(
            and(eq(tagsTable.userId, userId), eq(tagsTable.name, tag.name)),
          )
          .get()!
        TagsService.link(
          tagId,
          unique(flashcardIds).filter((id) => own.has(id)),
          tx,
        )
      }
    })
  }

  static isOwn(id: number, userId: string, executor: DbExecutor = db): boolean {
    return !!executor
      .select({ id: tagsTable.id })
      .from(tagsTable)
      .where(and(eq(tagsTable.id, id), eq(tagsTable.userId, userId)))
      .get()
  }

  /**
   * Adds one tag to many cards. Both must belong to the user already. Returns the cards
   * that did not have it.
   */
  static link(
    tagId: number,
    flashcardIds: number[],
    executor: DbExecutor = db,
  ): number[] {
    // a statement can have only so many values
    return cluster(flashcardIds, 1000).flatMap((some) =>
      executor
        .insert(flashcardsToTagsTable)
        .values(some.map((flashcardId) => ({ flashcardId, tagId })))
        .onConflictDoNothing()
        .returning({ id: flashcardsToTagsTable.flashcardId })
        .all()
        .map(({ id }) => id),
    )
  }

  /**
   * Gives the words of some tags another one and deletes these tags. Returns what undo
   * needs: the deleted tags for `assignToCards`, and the cards that got the other tag.
   */
  static merge(
    { ids, into }: TagDto.Input.Merge,
    userId: string,
  ): TagDto.Output.Merged | undefined {
    return db.transaction((tx) => {
      if (!TagsService.isOwn(into, userId, tx)) return undefined
      const merged = and(
        eq(tagsTable.userId, userId),
        inArray(tagsTable.id, listed(ids)),
        ne(tagsTable.id, into),
      )
      const rows = tx.select().from(tagsTable).where(merged).all()
      const links = tx
        .delete(flashcardsToTagsTable)
        .where(
          inArray(flashcardsToTagsTable.tagId, listed(mapProp(rows, 'id'))),
        )
        .returning(getColumns(flashcardsToTagsTable))
        .all()
      tx.delete(tagsTable).where(merged).run()
      const cards = Map.groupBy(links, ({ tagId }) => tagId)
      return {
        tags: rows.map(({ id, name, color, emoji }) => ({
          name,
          color,
          emoji,
          flashcardIds: mapProp(cards.get(id) ?? [], 'flashcardId'),
        })),
        added: TagsService.link(
          into,
          unique(mapProp(links, 'flashcardId')),
          tx,
        ),
      }
    })
  }

  /** Tags must belong to the user already. Synchronous, for use in transactions. */
  static linkTags(
    flashcardId: number,
    tagIds: number[],
    executor: DbExecutor = db,
  ) {
    if (!tagIds.length) return
    executor
      .insert(flashcardsToTagsTable)
      .values(tagIds.map((tagId) => ({ flashcardId, tagId })))
      .onConflictDoNothing()
      .run()
  }

  static async attachTagsByIds(
    flashcardId: number,
    tagIds: number[] = [],
    userId: string,
  ) {
    if (!tagIds.length) return

    const existingTags = await db.query.tagsTable.findMany({
      where: { userId, id: { in: unique(tagIds) } },
    })

    if (!existingTags.length) return

    TagsService.linkTags(flashcardId, mapProp(existingTags, 'id'))
  }

  static async detachTagsByIds(
    flashcardId: number,
    tagIds: number[] = [],
    userId: string,
  ) {
    if (!tagIds.length) return

    const existingTags = await db.query.tagsTable.findMany({
      where: { userId, id: { in: unique(tagIds) } },
    })

    if (!existingTags.length) return

    await db
      .delete(flashcardsToTagsTable)
      .where(
        and(
          eq(flashcardsToTagsTable.flashcardId, flashcardId),
          inArray(flashcardsToTagsTable.tagId, mapProp(existingTags, 'id')),
        ),
      )
  }
}
