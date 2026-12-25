import { mainDefinitions } from '@/lib/characters/overview'
import { describePart } from '@/lib/characters/parts'
import { cleanMemoryAid, MAX_AID_LENGTH } from '@/lib/dictionary/memory-aid'
import {
  isSameReading,
  readingsIn,
  type KnownCharacters,
} from '@/lib/suggestions/shared-characters'
import { isRecord, isText, unexpectedFormat } from './checks'

export interface WordToRemember {
  charText: string
  pinyinText: string
  definitions?: string[]
}

/** What the dictionary says about a character, as far as it is needed here. */
interface CharacterEntry {
  char: string
  decompositionTree?: { children: { char: string; definition: string }[] }
}

export interface CharacterToRemember {
  char: string
  pinyin: string
  definitions: string[]
  decompositionTree?: {
    children: { char: string; pinyin: string; definition: string }[]
  }
}

/** Only rough: it decides how simple the picture is. */
export function levelOf(knownCharacters: number) {
  if (knownCharacters < 150) return 'beginner'
  return knownCharacters < 800 ? 'intermediate' : 'advanced'
}

/** Only what the AI needs: tokens cost the user money. */
export function memoryAidRequest(
  word: WordToRemember,
  known: KnownCharacters,
  entries: CharacterEntry[],
  /** An earlier suggestion that the user did not want. */
  not?: string,
) {
  const chars = readingsIn(word).map(({ char, pinyin }) => {
    const knownFrom = known
      .get(char)
      ?.find(
        (reading) =>
          isSameReading(reading.pinyin, pinyin) &&
          reading.word !== word.charText,
      )?.word
    if (knownFrom) return { char, knownFrom }
    const parts = entries
      .find((entry) => entry.char === char && entry.decompositionTree)
      ?.decompositionTree?.children.map((part) =>
        `${part.char} ${describePart(part.definition)}`.trim(),
      )
    return { char, ...(parts?.length && { parts }) }
  })
  return {
    word: word.charText,
    pinyin: word.pinyinText,
    meanings: mainDefinitions(word.definitions ?? []),
    level: levelOf(known.size),
    chars,
    ...(not && { not }),
  }
}

/** The same for a character, from its parts. It is shared, so it uses nothing about the user. */
export function characterAidRequest(
  character: CharacterToRemember,
  not?: string | null,
) {
  return {
    char: character.char,
    pinyin: character.pinyin,
    meanings: mainDefinitions(character.definitions),
    parts: (character.decompositionTree?.children ?? []).map((part) => {
      const meaning = describePart(part.definition)
      return {
        part: part.char,
        ...(part.pinyin && { pinyin: part.pinyin }),
        ...(meaning && { meaning }),
      }
    }),
    ...(not && { not }),
  }
}

/** One line, for a word or a character. */
export function parseMemoryAid(response: unknown): string {
  if (!isRecord(response) || !isText(response.aid)) throw unexpectedFormat()
  const aid = cleanMemoryAid(response.aid)
  if (!aid || aid.length > MAX_AID_LENGTH) throw unexpectedFormat()
  return aid
}
