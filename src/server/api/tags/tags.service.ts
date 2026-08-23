import { and, eq, inArray } from 'drizzle-orm/sqlite-core/expressions'

import db from '../../db/connection'
import { flashcardsToTagsTable, tagsTable } from '../../db/schema'
import { stripToSchema } from '../response'
import { TagDto } from './tags.schema'
import { omit, unique } from 'radashi'
import { mapProp } from '../collection'
import type { FindManyWhere } from '@/server/db/query-types'
import type { Static } from 'elysia'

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
      whereClause.name = { like: `%${name}%` }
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
    tag = omit(tag, ['id'])

    await db
      .update(tagsTable)
      .set({ ...tag })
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

  private static async attachTagsById(
    flashcardId: number,
    tagIds: number[] = [],
  ) {
    if (!tagIds.length) return
    await db
      .insert(flashcardsToTagsTable)
      .values(
        tagIds.map((tagId) => ({
          flashcardId,
          tagId,
        })),
      )
      .onConflictDoNothing()
  }
  static async attachTags(
    flashcardId: number,
    tagNames: string[] = [],
    userId: string,
  ) {
    if (!tagNames.length) return

    const existingTags = await db.query.tagsTable.findMany({
      where: {
        userId,
        name: {
          in: unique(tagNames),
        },
      },
    })

    if (!existingTags.length) return

    await this.attachTagsById(flashcardId, mapProp(existingTags, 'id'))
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

    await this.attachTagsById(flashcardId, mapProp(existingTags, 'id'))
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
