import type { WordFamily } from '@/lib/characters/word-family'
import { normalizePinyin, toSearchPinyin } from '@/lib/dictionary/pinyin'
import db from '@/server/db/connection'
import { map } from 'radashi'
import type { CharacterComponentDto, CharacterDto } from './characters.schema'

import { normalizeHanzi } from '@/lib/dictionary/dictionary'
import { characterComponentsTable, charactersTable } from '@/server/db/schema'
import { conflictUpdateAllColumns } from '@/server/db/updates'
import { eq, sql } from 'drizzle-orm'
import { EmptyFilter } from 'drizzle-orm/relations'
import { doInChunks, normalizeQueryStringArray } from '../../collection'

export abstract class CharactersService {
  static getKey(char: string, pinyin: string) {
    return `${char}-${normalizePinyin(pinyin)}`
  }
  static async addCharacters(
    characterList: CharacterDto.Input.Post[],
    update = false,
  ) {
    const chunkedResult = await doInChunks(
      characterList,
      100,
      1,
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
                'id',
                // not in the seeds, so they would be cleared
                'memoryAid',
                'wordFamily',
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

        return chunk.length
      },
    )
    return chunkedResult.reduce((acc, count) => acc + count, 0)
  }

  static async addCharacterComponents(
    componentList: CharacterComponentDto.Input.Post[],
  ) {
    if (componentList.length === 0) return 0

    const chunkedResult = await doInChunks(
      componentList,
      100,
      1,
      async (chunk) => {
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

        return chunk.length
      },
    )
    return chunkedResult.reduce((acc, count) => acc + count, 0)
  }
  /** For everyone; `null` deletes one. Returns false if there is no such character. */
  static saveAiAnswer(
    key: string,
    answer: { memoryAid: string | null } | { wordFamily: WordFamily | null },
  ): boolean {
    const saved = db
      .update(charactersTable)
      .set(answer)
      .where(eq(charactersTable.key, key))
      .returning({ id: charactersTable.id })
      .all()
    return saved.length > 0
  }

  static async getCharacters(
    queryItems: string[],
  ): Promise<CharacterDto.Output.Get[]> {
    queryItems = normalizeQueryStringArray(queryItems)
    // without this, a query without any conditions would return every character
    if (queryItems.length === 0) return []

    function isKey(item: string) {
      return item.includes('-')
    }
    function isHanzi(item: string) {
      return !isKey(item) && normalizeHanzi(item) === item
    }
    function isPinyin(item: string) {
      return !isKey(item) && !isHanzi(item)
    }

    let keys = queryItems.filter(isKey)
    let justHanzi = queryItems.filter(isHanzi)
    const readings = queryItems.filter(isPinyin).map(toSearchPinyin)
    const justPinyin = readings.filter((r) => r.hasTones).map((r) => r.pinyin)
    const tonelessPinyin = readings
      .filter((r) => !r.hasTones && r.pinyin)
      .map((r) => r.pinyin)

    const dbResults = await db.query.charactersTable.findMany({
      where: {
        OR: [
          { key: keys.length > 0 ? { in: keys } : EmptyFilter },
          { char: justHanzi.length > 0 ? { in: justHanzi } : EmptyFilter },
          { pinyin: justPinyin.length > 0 ? { in: justPinyin } : EmptyFilter },
          ...tonelessPinyin.map((term) => ({
            RAW: (table: typeof charactersTable) =>
              sql`${table.pinyin} LIKE ${term + '%'}  || '_' AND length(${table.pinyin}) = ${term.length + 1}`,
          })),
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
    return results
  }
  static async clearCharacters() {
    await db.delete(characterComponentsTable).execute()
    await db.delete(charactersTable).execute()
  }
}
