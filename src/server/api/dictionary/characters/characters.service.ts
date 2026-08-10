import { normalizePinyin } from '@/lib/dictionary/pinyin'
import db from '@/server/db/connection'
import { eq, inArray } from 'drizzle-orm/sqlite-core/expressions'
import { unique, group } from 'radashi'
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
import { sql } from 'drizzle-orm'
import { cluster, parallel } from 'radashi'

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
          characterId: number
          componentId: number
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
              characterId: 0, // Placeholder, will be resolved in the database
              componentId: 0, // Placeholder, will be resolved in the database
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
  static async getCharacters(keys: string[]): Promise<CharactersGetResult[]> {
    const dbResults = await db
      .select()
      .from(characters)
      .where(inArray(characters.key, keys))
      .leftJoin(
        characterToCharacterComponents,
        eq(characters.id, characterToCharacterComponents.characterId),
      )
      .leftJoin(
        characterComponents,
        eq(characterComponents.id, characterToCharacterComponents.componentId),
      )

    const grouped = group(dbResults, (row) => row.characters.key)

    const result: CharactersGetResult[] = []

    for (const [key, rows] of Object.entries(grouped)) {
      const characterRow = rows![0]

      let validRows =
        rows?.filter(
          (row) =>
            row.character_to_character_components !== null &&
            row.character_components !== null,
        ) ?? []

      result.push({
        ...characterRow.characters,
        components: validRows!
          .map((row) => ({
            ...row.character_components!,
            type: row.character_to_character_components!.type,
          }))
          .filter(Boolean),
      })
    }
    return result
  }
  static async clearCharacters() {
    await db.delete(characterToCharacterComponents).execute()
    await db.delete(characterComponents).execute()
    await db.delete(characters).execute()
  }
}
