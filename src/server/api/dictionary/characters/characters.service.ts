import { normalizePinyin } from '@/lib/dictionary/pinyin'
import db from '@/server/db/connection'
import { eq, inArray, or, and } from 'drizzle-orm/sqlite-core/expressions'
import { unique, group, fork, omit } from 'radashi'
import type {
  CharacterComponentInsert,
  CharacterInsert,
  CharactersGetResult,
  CharactersPostInput,
} from './characters.schema'

import {
  characterComponents,
  characters,
  characterToCharacterComponents,
  type CharacterComponentType,
} from '@/server/db/schema'
import { like, sql, type RelationsFilterCommons } from 'drizzle-orm'
import { cluster, parallel } from 'radashi'
import { normalizeHanzi } from '@/lib/dictionary/dictionary'
import { unfoldJunction } from '@/server/db/junction'

export abstract class CharactersService {
  static getKey(char: string, pinyin: string) {
    return `${char}-${normalizePinyin(pinyin)}`
  }
  static async addCharacters(characterList: CharactersPostInput[]) {
    const chunkedCharacterList = cluster(characterList, 100)

    const chunkedResult = await parallel(
      1,
      chunkedCharacterList,
      async (chunk) => {
        const characterItems: CharacterInsert[] = []
        let componentItems: CharacterComponentInsert[] = []
        const characterToComponentLinks: {
          characterKey: string
          componentKey: string
          type: CharacterComponentType
        }[] = []

        chunk.forEach((character) => {
          const characterPinyin = normalizePinyin(character.pinyin)
          const characterKey = this.getKey(character.char, characterPinyin)
          characterItems.push({
            ...character,
            pinyin: characterPinyin,
            key: characterKey,
            trad: character.trad ?? character.char,
            hsk: character.hsk,
            rank: character.rank,
            definitions: character.definitions ?? [],
          })
          character.components?.forEach((c) => {
            const pinyin = normalizePinyin(c.pinyin)
            const componentKey = this.getKey(c.char, pinyin)
            componentItems.push({
              ...c,
              key: componentKey,
              pinyin: pinyin,
              notes: c.notes ?? '',
              definition: c.definition,
            })
            characterToComponentLinks.push({
              characterKey: characterKey,
              componentKey: componentKey,
              type: c.type,
            })
          })
        })

        componentItems = unique(componentItems, (c) => c.key)

        if (characterItems.length <= 0) return 0

        await db.insert(characters).values(characterItems).onConflictDoNothing()

        if (characterToComponentLinks.length <= 0)
          return await db.$count(characters)
        await db
          .insert(characterComponents)
          .values(componentItems)
          .onConflictDoNothing()

        if (characterToComponentLinks.length <= 0)
          return await db.$count(characters)
        await db
          .insert(characterToCharacterComponents)
          .values(
            characterToComponentLinks.map((link) => ({
              characterId: sql`(select ${characters.id} from ${characters} where ${characters.key} = ${link.characterKey})`,
              componentId: sql`(select ${characterComponents.id} from ${characterComponents} where ${characterComponents.key} = ${link.componentKey})`,
              type: link.type,
            })),
          )
          .onConflictDoNothing()

        // Insert logic for linking characters to components

        return await db.$count(characters)
      },
    )
    return chunkedResult.reduce((acc, count) => acc + count, 0)
  }
  static async getCharacters(
    queryItems: string[],
  ): Promise<CharactersGetResult[]> {
    if (queryItems.length === 0) return []

    queryItems = unique(queryItems)
      .map((item) => item.trim())
      .filter((item) => item.length > 0)

    let dbResults = []
    function isKey(item: string) {
      return item.includes('-')
    }
    function isHanzi(item: string) {
      return !isKey(item) && normalizeHanzi(item) === item
    }
    function isPinyin(item: string) {
      return !isKey(item) && !isHanzi(item)
    }

    function isTonelessPinyin(item: string) {
      return isPinyin(item) && !/\d/.test(item)
    }
    let keys = queryItems.filter(isKey)
    let justHanzi = queryItems.filter(isHanzi)
    let justPinyin = queryItems.filter(isPinyin)
    let tonelessPinyin = queryItems.filter(isTonelessPinyin)

    dbResults = await db.query.characters.findMany({
      where: {
        OR: [
          { key: keys.length > 0 ? { in: keys } : undefined },
          { char: justHanzi.length > 0 ? { in: justHanzi } : undefined },
          { pinyin: justPinyin.length > 0 ? { in: justPinyin } : undefined },
          {
            OR: tonelessPinyin.map((term) => ({
              RAW: (table) =>
                sql`${table.pinyin} LIKE ${term + '%'}  || '_' AND length(${table.pinyin}) = ${term.length + 1}`,
            })),
          },
        ],
      },
      with: {
        characterToCharacterComponents: {
          with: {
            characterComponents: true,
          },
        },
      },
    })

    const result: CharactersGetResult[] = dbResults.map((row) =>
      unfoldJunction(
        row,
        'characterToCharacterComponents',
        'characterComponents',
        'components',
        ['characterId', 'componentId'],
      ),
    )
    return result
  }
  static async clearCharacters() {
    await db.delete(characterToCharacterComponents).execute()
    await db.delete(characterComponents).execute()
    await db.delete(characters).execute()
  }
}
