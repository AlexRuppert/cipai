import { eq } from 'drizzle-orm/sqlite-core/expressions'

import db from '../../db/connection'
import { tags } from '../../db/schema'
import { getPaginationQueryValues } from '../utils'
import type {
  TagGetResult,
  TagPostInput,
  TagPutInput,
  TagsQuery,
} from './tags.schema'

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

  static async create(tag: TagPostInput): _TagGet {
    await db
      .insert(tags)
      .values({ ...tag })
      .onConflictDoNothing()
    return (await TagService.all({ name: tag.name }))[0]
  }

  static async update(id: number, tag: TagPutInput): _TagGet {
    await db
      .update(tags)
      .set({ ...tag })
      .where(eq(tags.id, id))
    return TagService.get(id)
  }

  static async delete(id: number): Promise<void> {
    await db.delete(tags).where(eq(tags.id, id))
  }
}
