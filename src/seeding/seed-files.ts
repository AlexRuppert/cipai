import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import type {
  CharacterDto,
  CharacterComponentDto,
} from '@/server/api/dictionary/characters/characters.schema'

import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'

const seedDirectory = resolve(process.cwd(), 'dist/seeds')

async function readSeedFile<T>(fileName: string): Promise<T> {
  const filePath = resolve(seedDirectory, fileName)

  try {
    const content = await readFile(filePath, 'utf8')
    return JSON.parse(content) as T
  } catch (error) {
    throw new Error(
      `Missing generated seed file at ${filePath}. Run \"bun run seed:generate\" first.`,
      { cause: error },
    )
  }
}

export function loadCharacterSeeds() {
  return readSeedFile<CharacterDto.Input.Post[]>('characters.json')
}

export function loadCharacterComponentSeeds() {
  return readSeedFile<CharacterComponentDto.Input.Post[]>(
    'charactersComponents.json',
  )
}

export function loadPhraseSeeds() {
  return readSeedFile<PhraseDto.Input.Post[]>('phrases.json')
}
