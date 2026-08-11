import { normalizePinyin } from '@/lib/dictionary/pinyin'
import db from '@/server/db/connection'
import { eq, inArray, or, and } from 'drizzle-orm/sqlite-core/expressions'
import { unique, group, fork } from 'radashi'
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
import { like, sql } from 'drizzle-orm'
import { cluster, parallel } from 'radashi'
import { normalizeHanzi } from '@/lib/dictionary/dictionary'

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
            hsk: character.hsk ?? 0,
            rank: character.rank ?? 0,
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

    const conditions = [
      keys.length > 0 ? inArray(characters.key, keys) : undefined,
      justHanzi.length > 0 ? inArray(characters.char, justHanzi) : undefined,
      justPinyin.length > 0
        ? inArray(characters.pinyin, justPinyin)
        : undefined,
      ...tonelessPinyin.map((term) =>
        and(
          like(characters.pinyin, `${term}%`),
          sql`length(${characters.pinyin}) = ${term.length + 1}`,
        ),
      ),
    ]

    dbResults = await db
      .select()
      .from(characters)
      .where(or(...conditions))
      .leftJoin(
        characterToCharacterComponents,
        eq(characters.id, characterToCharacterComponents.characterId),
      )
      .leftJoin(
        characterComponents,
        eq(characterComponents.id, characterToCharacterComponents.componentId),
      )
      .orderBy(characters.hsk, characters.rank)

    const grouped = group(dbResults, (row) => row.characters.key)

    const result: CharactersGetResult[] = Object.values(grouped).map((rows) => {
      const characters = rows![0].characters
      let componentRows =
        rows?.filter(
          (row) =>
            row.character_to_character_components !== null &&
            row.character_components !== null,
        ) ?? []
      const components = componentRows.map((row) => ({
        ...row.character_components!,
        type: row.character_to_character_components!.type,
      }))
      return {
        ...characters,
        components,
      }
    })

    return result
  }
  static async clearCharacters() {
    await db.delete(characterToCharacterComponents).execute()
    await db.delete(characterComponents).execute()
    await db.delete(characters).execute()
  }
}
