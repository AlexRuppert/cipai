import { eq } from 'drizzle-orm/sqlite-core/expressions'

import db from '../../db/connection'
import { flashcardsToTags, tags } from '../../db/schema'
import { getPaginationQueryValues, omitIds } from '../utils'
import type {
  TagGetResult,
  TagPostInput,
  TagPutInput,
  TagsQuery,
} from './tags.schema'
import { omit } from 'radashi'

type _TagGet = Promise<TagGetResult | undefined>

export abstract class TagService {
  static async all(query: TagsQuery): Promise<TagGetResult[]> {
    const { name } = query
    let where = {}
    if (name?.length) {
      where = { name: { like: `%${name}%` } }
    }

    return db.query.tags.findMany({
      where,
      ...getPaginationQueryValues(query),
    })
  }
  static async get(id: number): _TagGet {
    const tag = await db.query.tags.findFirst({
      where: { id },
    })
    return tag
  }
  static async getByNames(
    names: string[],
  ): Promise<TagGetResult[] | undefined> {
    const tags = await db.query.tags.findMany({
      where: { name: { in: names } },
    })
    return tags
  }

  static async create(tag: TagPostInput): _TagGet {
    await TagService.createMultiple([tag])

    const existingTags = await TagService.getByNames([tag.name])
    return existingTags?.[0]
  }

  static async createMultiple(
    manyTags: TagPostInput[],
  ): Promise<TagGetResult[] | undefined> {
    if (!manyTags.length) return [] as TagGetResult[]
    const names = manyTags.map((tag) => tag.name)
    await db.insert(tags).values(manyTags).onConflictDoNothing()
    const existingTags = await TagService.getByNames(names)
    return existingTags
  }

  static async update(id: number, tag: TagPutInput): _TagGet {
    tag = omitIds(tag)
    await db
      .update(tags)
      .set({ ...tag })
      .where(eq(tags.id, id))
    return TagService.get(id)
  }

  static async delete(id: number): Promise<void> {
    await db.delete(flashcardsToTags).where(eq(flashcardsToTags.tagId, id))
    await db.delete(tags).where(eq(tags.id, id))
  }
}
