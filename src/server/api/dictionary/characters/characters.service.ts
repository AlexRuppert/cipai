import { normalizePinyin } from '@/lib/dictionary/pinyin'
import db from '@/server/db/connection'
import { map, unique } from 'radashi'
import type { CharacterComponentDto, CharacterDto } from './characters.schema'

import { normalizeHanzi } from '@/lib/dictionary/dictionary'
import { characterComponentsTable, charactersTable } from '@/server/db/schema'
import { conflictUpdateAllColumns } from '@/server/db/updates'
import { sql } from 'drizzle-orm'
import { cluster, parallel } from 'radashi'

export abstract class CharactersService {
  static getKey(char: string, pinyin: string) {
    return `${char}-${normalizePinyin(pinyin)}`
  }
  static async addCharacters(
    characterList: CharacterDto.Input.Post[],
    update = false,
  ) {
    const chunkedCharacterList = cluster(characterList, 100)

    const chunkedResult = await parallel(
      1,
      chunkedCharacterList,
      async (chunk) => {
        const characterItems: CharacterDto.Row.Create[] = []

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
        })

        if (characterItems.length <= 0) return 0
        if (update) {
          await db
            .insert(charactersTable)
            .values(characterItems)
            .onConflictDoUpdate({
              target: charactersTable.key,
              set: conflictUpdateAllColumns(charactersTable, [
                'char',
                'pinyin',
              ]),
            })
        } else {
          await db
            .insert(charactersTable)
            .values(characterItems)
            .onConflictDoNothing()
        }

        // Insert logic for linking characters to components

        return await db.$count(charactersTable)
      },
    )
    return chunkedResult.reduce((acc, count) => acc + count, 0)
  }

  static async addCharacterComponents(
    componentList: CharacterComponentDto.Input.Post[],
  ) {
    if (componentList.length === 0) return 0

    const chunkedComponentList = cluster(componentList, 100)

    const chunkedResult = await parallel(
      1,
      chunkedComponentList,
      async (chunk) => {
        if (chunk.length === 0) return 0

        await db
          .insert(characterComponentsTable)
          .values(chunk)
          .onConflictDoUpdate({
            target: characterComponentsTable.char,
            set: conflictUpdateAllColumns(characterComponentsTable, [
              'id',
              'char',
            ]),
          })

        return await db.$count(characterComponentsTable)
      },
    )
    return chunkedResult.reduce((acc, count) => acc + count, 0)
  }
  static async getCharacters(
    queryItems: string[],
  ): Promise<CharacterDto.Output.Get[]> {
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

    dbResults = await db.query.charactersTable.findMany({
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
        characterComponentsTable: true,
      },
    })

    const result: CharacterDto.Output.Get[] = await map(
      dbResults,
      async (row) => {
        let decompositionTree = undefined
        if (row.characterComponentsTable != null)
          decompositionTree =
            await CharactersService.getCharacterDecompositions(
              row.characterComponentsTable,
            )

        return {
          ...row,

          decompositionTree: decompositionTree,
        }
      },
    )

    return result
  }

  static async getCharacterDecompositions(
    characterComponent: CharacterComponentDto.Row.Select,
  ): Promise<CharacterDto.Output.DecompositionNode> {
    const allDecompositions = await db.query.characterComponentsTable.findMany({
      where: {
        char: { in: characterComponent.allDecompositionItems },
      },
    })

    const decompositionsByChar = new Map(
      allDecompositions.map((item) => [item.char, item]),
    )

    const buildNode = (
      nodeChar: string,
      nodeDecomposition: string[],
      ancestors: ReadonlySet<string>,
    ): CharacterDto.Output.DecompositionNode => {
      const component = decompositionsByChar.get(nodeChar)
      const nextAncestors = new Set(ancestors).add(nodeChar)

      return {
        char: nodeChar,
        pinyin: component?.pinyin ?? '',
        definition: component?.definition ?? '',
        children: nodeDecomposition.map((childChar) => {
          const child = decompositionsByChar.get(childChar)
          return buildNode(
            childChar,
            nextAncestors.has(childChar) ? [] : (child?.decomposition ?? []),
            nextAncestors,
          )
        }),
      }
    }

    return buildNode(
      characterComponent.char,
      characterComponent.decomposition,
      new Set(),
    )
  }

  static async getCharactersPinyin(
    chars: string[],
  ): Promise<{ char: string; pinyin: string }[]> {
    const results = await db.query.charactersTable.findMany({
      where: {
        char: { in: chars },
      },
      columns: {
        char: true,
        pinyin: true,
      },
    })
    console.log('getCharactersPinyin results:', results)
    return results
  }
  static async clearCharacters() {
    await db.delete(characterComponentsTable).execute()
    await db.delete(charactersTable).execute()
  }
}
