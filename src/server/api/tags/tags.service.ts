import { and, eq, inArray } from 'drizzle-orm/sqlite-core/expressions'

import db, { type DbExecutor } from '../../db/connection'
import { contains } from '../../db/contains'
import { flashcardsToTagsTable, tagsTable } from '../../db/schema'
import { stripToSchema } from '../response'
import { TagDto } from './tags.schema'
import { pick, unique } from 'radashi'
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

  static async delete(id: number, userId: string): Promise<void> {
    const tag = await TagsService.get(id, userId)
    if (!tag) return
    await db
      .delete(flashcardsToTagsTable)
      .where(eq(flashcardsToTagsTable.tagId, id))
    await db
      .delete(tagsTable)
      .where(and(eq(tagsTable.id, id), eq(tagsTable.userId, userId)))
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
