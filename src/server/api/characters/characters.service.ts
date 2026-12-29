import { mainFirst } from '@/lib/dictionary/meanings'
import { findLookalikes } from '@/lib/characters/lookalikes'
import {
  collectOwn,
  countCommon,
  mainDefinitions,
  type OwnCharacter,
  type OwnWord,
} from '@/lib/characters/overview'
import { isNear, MEANING_PARTS } from '@/lib/characters/meaning-parts'
import { findRelatives, hasPart, soundPart } from '@/lib/characters/roles'
import { askAbout, type SoundFamily } from '@/lib/characters/training'
import { isHanzi } from '@/lib/dictionary/pinyin'
import { confusedTexts } from '@/lib/mix-ups/mix-ups'
import { statusOf } from '@/lib/reader/reading'
import {
  collectCharacters,
  isSameReading,
  readingsIn,
  type KnownCharacters,
} from '@/lib/suggestions/shared-characters'
import { isUseful } from '@/lib/suggestions/suggest'
import { shuffle } from '@/lib/training/certainty'
import db from '@/server/db/connection'
import { containsAny } from '@/server/db/contains'
import { listed } from '@/server/db/listed'
import {
  characterComponentsTable,
  charactersTable,
  phrasesTable,
} from '@/server/db/schema'
import { isFromDictionary } from '@/server/db/from-dictionary'
import { and, eq, inArray, lt, lte, min } from 'drizzle-orm'
import { mapProp } from '../collection'
import { partMeaning, rolesOf } from './character-roles'
import { ownTexts, ownWords } from '../flashcards/own-words'
import { TrainingService } from '../training/training.service'
import type { CharactersDto } from './characters.schema'

/** Characters after these are rare in everyday texts. */
const COMMON = 3000
const NO_RANK = 999_999
/** Enough to have several syllables that sound alike. */
const COMMON_SOUNDS = 1000
/** Readings that only rarer words have are not worth knowing on their own. */
const MAX_WORD_RANK = 5000
const NEXT_SHOWN = 12
/** Up to here it is faster to let the database look for characters. */
const FEW_CHARS = 100
const WORD_DEFINITIONS = 3
/** For one part, so that rounds differ. */
const WRONG_CHARACTERS = 8

type Definitions = Map<string, { pinyin: string; definitions: string[] }[]>

function definitionsOf(
  readings: { pinyin: string; definitions: string[] }[] = [],
  pinyin: string,
): string[] {
  const found =
    readings.find((r) => r.pinyin === pinyin) ??
    readings.find((r) => isSameReading(r.pinyin, pinyin))
  return mainDefinitions(found?.definitions ?? [])
}

export abstract class CharacterOverviewService {
  /** The characters of the user's words, without what only the training needs. */
  static overview(userId: string): CharactersDto.Overview {
    const words = CharacterOverviewService.words(userId)
    const common = CharacterOverviewService.common()
    const places = new Map(common.map((char, index) => [char, index + 1]))
    const own = CharacterOverviewService.inOrder(collectOwn(words), places)

    const ownChars = new Set(mapProp(own, 'char'))
    const next = common
      .filter((char) => !ownChars.has(char))
      .slice(0, NEXT_SHOWN)
    const usual = CharacterOverviewService.usualReadings(
      own,
      next,
      new Set(mapProp(words, 'id')),
    )
    const known = new Set(
      mapProp(
        own.filter(({ isKnown }) => isKnown),
        'char',
      ),
    )
    return {
      characters: own.map((character) => ({
        ...character,
        place: places.get(character.char) ?? null,
        others: CharacterOverviewService.otherReadings(character, usual),
      })),
      common: countCommon(common, known),
      next: CharacterOverviewService.glosses(
        next,
        usual,
        CharacterOverviewService.definitions(next),
      ),
    }
  }

  /** The characters of words that were reviewed or marked as known. */
  static trainable(userId: string): CharactersDto.Trainable {
    const words = CharacterOverviewService.words(userId)
    return collectOwn(words).filter(({ isReviewed }) => isReviewed)
  }

  /** Questions about these characters. Leaves out those that are in none of the user's words. */
  static round(chars: string[], userId: string): CharactersDto.Round {
    const library = ownTexts(userId)
    const texts = new Set(mapProp(library, 'charText'))
    const ownChars = [...new Set([...texts].join(''))].filter(isHanzi)
    const needed = [
      ...chars,
      ...CharacterOverviewService.withSameSound(chars, ownChars),
    ]
    // with their learning state, loading all words would take many times longer
    const words = CharacterOverviewService.words(
      userId,
      library
        .filter(({ charText }) =>
          needed.some((char) => charText.includes(char)),
        )
        .map(({ id }) => id),
    )
    const found = new Map(collectOwn(words).map((c) => [c.char, c]))
    const asked = [...new Set(chars)].flatMap((char) => found.get(char) ?? [])

    const lookalikes = CharacterOverviewService.lookalikes(
      mapProp(asked, 'char'),
      ownChars,
    )
    const definitions = CharacterOverviewService.definitions(
      mapProp(asked, 'char'),
    )
    const described = CharacterOverviewService.describeWords(
      words,
      asked.flatMap(({ readings }) =>
        readings.flatMap(({ wordIds }) => wordIds),
      ),
    )
    const questions = askAbout(
      asked.map((character) => ({
        ...character,
        readings: character.readings.map((reading) => ({
          ...reading,
          definitions: definitionsOf(
            definitions.get(character.char),
            reading.pinyin,
          ),
        })),
        lookalikes: lookalikes.get(character.char) ?? [],
        family: CharacterOverviewService.soundFamily(
          character,
          [...found.values()],
          mapProp(definitions.get(character.char) ?? [], 'pinyin'),
        ),
      })),
      new Map(described.map((word) => [word.id, word])),
      {
        chars: ownChars,
        texts,
        sounds: CharacterOverviewService.sounds(),
        confusedWith: confusedTexts(TrainingService.mixUps(userId)),
      },
    )

    const options = [
      ...new Set(
        questions.flatMap((q) =>
          q.kind === 'gap' || q.kind === 'lookalikes' ? q.options : [],
        ),
      ),
    ]
    const usual = CharacterOverviewService.usualReadings(asked, options)
    return {
      questions: questions.map((question) => ({
        ...question,
        clues:
          question.kind === 'lookalikes'
            ? CharacterOverviewService.clues(question.options)
            : [],
        character: {
          ...question.character,
          others: CharacterOverviewService.otherReadings(
            question.character,
            usual,
          ),
        },
      })),
      words: described,
      glosses: CharacterOverviewService.glosses(
        options,
        usual,
        CharacterOverviewService.definitions(options),
      ),
    }
  }

  /** For each common part the characters to explain and to ask it with. */
  static parts(userId: string): CharactersDto.Parts {
    const own = new Set(mapProp(ownTexts(userId), 'charText').join(''))
    const all = MEANING_PARTS.flatMap(({ examples }) => examples)
    const partsOf = CharacterOverviewService.allParts(mapProp(all, 'char'))
    return MEANING_PARTS.map((part) => {
      const excluded = MEANING_PARTS.filter(
        (other) => other === part || isNear(other, part),
      )
      const isWrong = ({ char }: { char: string }) =>
        !excluded.some((other) => hasPart(partsOf(char), other.char))
      return {
        char: part.char,
        examples: part.examples.toSorted(
          (a, b) => Number(own.has(b.char)) - Number(own.has(a.char)),
        ),
        wrong: shuffle(all.filter(isWrong)).slice(0, WRONG_CHARACTERS),
      }
    })
  }

  /** Everything that can be seen in a character, also the parts of its parts. */
  private static allParts(chars: string[]): (char: string) => string[] {
    const rows = db
      .select({
        char: characterComponentsTable.char,
        direct: characterComponentsTable.decomposition,
        all: characterComponentsTable.allDecompositionItems,
      })
      .from(characterComponentsTable)
      .where(inArray(characterComponentsTable.char, listed(chars)))
      .all()
    const found = new Map(
      rows.map(({ char, direct, all }) => [char, [...direct, ...all]]),
    )
    return (char) => [...rolesOf(char).meaning, ...(found.get(char) ?? [])]
  }

  /** Those of the user's characters that may help to read `chars`. */
  private static withSameSound(chars: string[], own: string[]): string[] {
    const partsOf = (char: string) => mapProp(rolesOf(char).sound, 'char')
    const parts = new Set(chars.flatMap(partsOf))
    return own.filter(
      (char) =>
        parts.has(char) || partsOf(char).some((part) => parts.has(part)),
    )
  }

  /** `own` may contain characters that the user has not met yet. */
  private static soundFamily(
    { char, readings }: OwnCharacter,
    own: OwnCharacter[],
    allReadings: string[],
  ): SoundFamily | null {
    const met = own
      .filter(({ isReviewed }) => isReviewed)
      .flatMap((other) =>
        other.readings.map(({ pinyin }) => ({ char: other.char, pinyin })),
      )
    for (const { pinyin } of readings) {
      const part = soundPart(char, pinyin, rolesOf)
      const relatives = findRelatives({ char, pinyin }, met, rolesOf)
      if (part && relatives?.role === 'sound')
        return {
          pinyin,
          part: { char: part.char, pinyin: part.pinyin },
          relative: relatives.characters[0]!,
          allReadings: [...allReadings, ...mapProp(readings, 'pinyin')],
        }
    }
    return null
  }

  /** The readings of the most common characters. */
  private static sounds(): string[] {
    const rows = db
      .selectDistinct({ pinyin: charactersTable.pinyin })
      .from(charactersTable)
      .where(lte(charactersTable.rank, COMMON_SOUNDS))
      .all()
    return mapProp(rows, 'pinyin')
  }

  /** What tells characters apart that look alike: 氵 in 清 and 讠 in 请. */
  private static clues(chars: string[]) {
    const clues = chars.flatMap((char) => {
      const [part] = rolesOf(char).meaning
      return part ? [{ char, part, meaning: partMeaning(part) }] : []
    })
    const isClear = new Set(mapProp(clues, 'meaning')).size === chars.length
    return isClear ? clues : []
  }

  /** Characters that the user can read in some word, each reading with one word. */
  static known(userId: string): CharactersDto.Known {
    const words = CharacterOverviewService.words(userId)
    const known = collectCharacters(words.filter(({ isKnown }) => isKnown))
    return [...known].map(([char, readings]) => ({ char, readings }))
  }

  /**
   * The user's words, the best known first, or only those with these ids. A word is
   * known as in the reader.
   */
  private static words(userId: string, ids?: number[]): OwnWord[] {
    return ownWords(userId, ids).map(
      ({ id, charText, pinyinText, isReviewed, isMarked, level }) => ({
        id,
        charText,
        pinyinText,
        isKnown: statusOf({ level, isKnown: isMarked }) === 'known',
        isReviewed: isReviewed || isMarked,
      }),
    )
  }

  /** The most common first: those with a place, then the others by their rank. */
  private static inOrder(
    characters: OwnCharacter[],
    places: ReadonlyMap<string, number>,
  ): OwnCharacter[] {
    const rare = mapProp(characters, 'char').filter((char) => !places.has(char))
    const rank = min(charactersTable.rank)
    const ranks = new Map(
      db
        .select({ char: charactersTable.char, rank })
        .from(charactersTable)
        .where(inArray(charactersTable.char, listed(rare)))
        .groupBy(charactersTable.char)
        .all()
        .map((row) => [row.char, row.rank]),
    )
    const orderOf = ({ char }: OwnCharacter) =>
      places.get(char) ?? COMMON + (ranks.get(char) ?? NO_RANK)
    return characters.toSorted((a, b) => orderOf(a) - orderOf(b))
  }

  /** The most common characters, the most common first. Reads only an index. */
  private static common(): string[] {
    const rows = db
      .select({ char: charactersTable.char })
      .from(charactersTable)
      .where(lt(charactersTable.rank, NO_RANK))
      .orderBy(charactersTable.rank, charactersTable.char)
      // one with several readings is there several times, about 1.2 times on average
      .limit(COMMON * 1.5)
      .all()
    return [...new Set(mapProp(rows, 'char').filter(isHanzi))].slice(0, COMMON)
  }

  /**
   * Readings of characters in frequent words, the most frequent first: all for `chars`, and
   * at least those that the user's words do not have for `own`. Opening the rows of all
   * frequent words is slow, so an index tells first which words matter. Those with an id in
   * `ownIds` do not, unless they are needed for `chars`.
   */
  private static usualReadings(
    own: OwnCharacter[],
    chars: string[],
    ownIds: ReadonlySet<number> = new Set(),
  ): KnownCharacters {
    const ownReadings = new Map(
      own.map(({ char, readings }) => [char, readings]),
    )
    const all = new Set(chars)
    const matters = ({ char, pinyin }: { char: string; pinyin: string }) =>
      all.has(char) ||
      (ownReadings.has(char) &&
        !ownReadings.get(char)!.some((r) => isSameReading(r.pinyin, pinyin)))
    const wanted = [...ownReadings.keys(), ...chars]
    const ids = db
      .select({
        id: phrasesTable.id,
        charText: phrasesTable.charText,
        pinyinText: phrasesTable.pinyinText,
      })
      .from(phrasesTable)
      .where(
        and(
          lte(phrasesTable.rank, MAX_WORD_RANK),
          eq(phrasesTable.isRetired, false),
          wanted.length <= FEW_CHARS
            ? containsAny(phrasesTable.charText, wanted)
            : undefined,
        ),
      )
      .all()
      .filter((word) => !ownIds.has(word.id) && readingsIn(word).some(matters))
      .map(({ id }) => id)
    const rows = db
      .select({
        charText: phrasesTable.charText,
        pinyinText: phrasesTable.pinyinText,
        rank: phrasesTable.rank,
        definitions: phrasesTable.definitions,
      })
      .from(phrasesTable)
      .where(
        and(
          inArray(phrasesTable.id, listed(ids)),
          // the pinyin of AI entries may be wrong
          isFromDictionary,
        ),
      )
      .orderBy(phrasesTable.rank, phrasesTable.id)
      .all()
    return collectCharacters(
      rows.filter(({ definitions, rank }) => isUseful(definitions, rank)),
    )
  }

  /** What the characters mean in their most usual reading. */
  private static glosses(
    chars: string[],
    usual: KnownCharacters,
    definitions: Definitions,
  ): CharactersDto.Gloss[] {
    return chars.flatMap((char) => {
      const entries = definitions.get(char)
      const pinyin = usual.get(char)?.[0]?.pinyin ?? entries?.[0]?.pinyin
      return pinyin
        ? [{ char, pinyin, definitions: definitionsOf(entries, pinyin) }]
        : []
    })
  }

  /** Pinyin of usual readings that none of the user's words has. */
  private static otherReadings(
    { char, readings }: { char: string; readings: { pinyin: string }[] },
    usual: KnownCharacters,
  ) {
    const others: string[] = []
    for (const { pinyin } of usual.get(char) ?? []) {
      const isSame = (other: string) => isSameReading(other, pinyin)
      if (!mapProp(readings, 'pinyin').some(isSame) && !others.some(isSame))
        others.push(pinyin)
    }
    return others
  }

  /** Among common characters and those of the user. */
  static lookalikes(chars: string[], own: string[]) {
    const columns = {
      char: characterComponentsTable.char,
      parts: characterComponentsTable.decomposition,
    }
    const common = db
      .select(columns)
      .from(charactersTable)
      .innerJoin(
        characterComponentsTable,
        eq(characterComponentsTable.char, charactersTable.char),
      )
      .where(lte(charactersTable.rank, COMMON))
      .orderBy(charactersTable.rank)
      .all()
    const partsOf = new Map(common.map(({ char, parts }) => [char, parts]))
    const rare = db
      .select(columns)
      .from(characterComponentsTable)
      .where(
        inArray(
          characterComponentsTable.char,
          listed(own.filter((char) => !partsOf.has(char))),
        ),
      )
      .all()
    for (const { char, parts } of rare) partsOf.set(char, parts)
    return findLookalikes(chars, [...partsOf.keys()], partsOf)
  }

  private static definitions(chars: string[]): Definitions {
    const rows = db
      .select({
        char: charactersTable.char,
        pinyin: charactersTable.pinyin,
        definitions: charactersTable.definitions,
      })
      .from(charactersTable)
      .where(inArray(charactersTable.char, listed(chars)))
      .orderBy(charactersTable.id)
      .all()
    return Map.groupBy(rows, ({ char }) => char)
  }

  private static describeWords(
    words: OwnWord[],
    ids: number[],
  ): CharactersDto.Word[] {
    const definitions = new Map(
      db
        .select({
          id: phrasesTable.id,
          definitions: phrasesTable.definitions,
          explanation: phrasesTable.explanation,
        })
        .from(phrasesTable)
        .where(inArray(phrasesTable.id, listed(ids)))
        .all()
        .map((row) => [row.id, mainFirst(row)]),
    )
    return words
      .filter(({ id }) => definitions.has(id))
      .map((word) => ({
        ...word,
        definitions: definitions.get(word.id)!.slice(0, WORD_DEFINITIONS),
      }))
  }
}
