import { and, eq } from 'drizzle-orm/sqlite-core/expressions'

import db from '../../db/connection'
import { flashcardsToTags, tags } from '../../db/schema'
import { stripToSchema } from '../response'
import {
  tagGetResult,
  type TagGetResult,
  type TagInsert,
  type TagPostInput,
  type TagPutInput,
  type TagSelect,
  type TagsQuery,
} from './tags.schema'
import { omit, unique } from 'radashi'
import { mapProp } from '../collection'
import type { FindManyWhere } from '@/server/db/query-types'

type _TagGet = Promise<TagGetResult | undefined>

export abstract class TagsService {
  static mapDbToDtoTag(tagRow: TagSelect): TagGetResult {
    return stripToSchema(tagGetResult, tagRow)
  }
  static mapDbArrayToDtoTag(tagRows: TagSelect[]): TagGetResult[] {
    return tagRows.map(TagsService.mapDbToDtoTag)
  }
  static async all(query: TagsQuery, userId: string): Promise<TagGetResult[]> {
    const { name } = query
    let whereClause: FindManyWhere<typeof db.query.tags> = { userId }
    if (name?.length) {
      whereClause.name = { like: `%${name}%` }
    }

    const tags = await db.query.tags.findMany({
      where: whereClause,
    })
    return TagsService.mapDbArrayToDtoTag(tags)
  }
  static async get(id: number, userId: string): _TagGet {
    const tag = await db.query.tags.findFirst({
      where: { id, userId },
    })
    return tag ? TagsService.mapDbToDtoTag(tag) : undefined
  }
  static async getByNames(
    names: string[],
    userId: string,
  ): Promise<TagGetResult[]> {
    const tags = await db.query.tags.findMany({
      where: { userId, name: { in: names } },
    })
    return TagsService.mapDbArrayToDtoTag(tags)
  }

  static async create(tag: TagPostInput, userId: string): _TagGet {
    const existingTags = await TagsService.createMultiple([tag], userId)
    return existingTags?.[0]
  }

  static async createMultiple(
    tagItems: TagPostInput[],
    userId: string,
  ): Promise<TagGetResult[] | undefined> {
    if (!tagItems.length) return []

    const tagValues: TagInsert[] = tagItems.map((tag) => ({ ...tag, userId }))

    await db.insert(tags).values(tagValues).onConflictDoNothing()
    const existingTags = await TagsService.getByNames(
      mapProp(tagItems, 'name'),
      userId,
    )
    return existingTags
  }

  static async update(id: number, tag: TagPutInput, userId: string): _TagGet {
    tag = omit(tag, ['id'])

    await db
      .update(tags)
      .set({ ...tag })
      .where(and(eq(tags.id, id), eq(tags.userId, userId)))
    return TagsService.get(id, userId)
  }

  static async delete(id: number, userId: string): Promise<void> {
    const tag = await TagsService.get(id, userId)
    if (!tag) return
    await db.delete(flashcardsToTags).where(eq(flashcardsToTags.tagId, id))
    await db.delete(tags).where(eq(tags.id, id))
  }

  private static async attachTagsById(
    flashcardId: number,
    tagIds: number[] = [],
  ) {
    if (!tagIds.length) return
    await db
      .insert(flashcardsToTags)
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

    const existingTags = await db.query.tags.findMany({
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
}
