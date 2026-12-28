import { mainDefinitions } from '@/lib/characters/overview'
import {
  chooseWrongParts,
  describePart,
  isWhole,
  realParts,
} from '@/lib/characters/parts'
import { shareMeaning } from '@/lib/dictionary/synonyms'
import { readingsIn } from '@/lib/suggestions/shared-characters'
import { isUseful } from '@/lib/suggestions/suggest'
import { shuffle } from '@/lib/training/certainty'
import db from '@/server/db/connection'
import { isFromDictionary } from '@/server/db/from-dictionary'
import { listed } from '@/server/db/listed'
import {
  characterComponentsTable,
  flashcardsTable,
  phrasesTable,
} from '@/server/db/schema'
import { and, eq, inArray, lte } from 'drizzle-orm'
import { CharacterOverviewService } from '../characters/characters.service'
import { mapProp } from '../collection'
import type { FlashcardDto } from './flashcards.schema'
import { ownTexts, ownWords } from './own-words'

const WRONG = 3
/** More at once would be too much to remember. */
const MAX_NEW_CHARACTERS = 2
/** Drawn from the library, so that a few of them fit. */
const OWN_SAMPLE = 60
/** Words that everybody meets, if the library is still small. */
const COMMON_RANK = 600

type Introductions = FlashcardDto.Output.Introductions
type Character = Introductions[number]['characters'][number]
interface Word {
  charText: string
  pinyinText: string
  definitions: string[]
}

const isVerb = ({ definitions }: Word) => definitions[0]!.startsWith('to ')

/** What helps the user to get to know new words before they are asked for the first time. */
export abstract class IntroductionService {
  static choose(ids: number[], userId: string): Introductions {
    const words = db
      .select({
        id: flashcardsTable.id,
        charText: phrasesTable.charText,
        pinyinText: phrasesTable.pinyinText,
        definitions: phrasesTable.definitions,
      })
      .from(flashcardsTable)
      .innerJoin(phrasesTable, eq(flashcardsTable.phraseId, phrasesTable.id))
      .where(
        and(
          eq(flashcardsTable.userId, userId),
          inArray(flashcardsTable.id, listed(ids)),
        ),
      )
      .all()
    if (!words.length) return []
    const library = ownTexts(userId)
    const others = IntroductionService.others(words, library)
    const characters = IntroductionService.newCharacters(
      words,
      mapProp(library, 'charText'),
      userId,
    )
    return words.map((word) => ({
      id: word.id,
      wrongMeanings: IntroductionService.wrongMeanings(word, others),
      characters: characters(word),
    }))
  }

  /** Words whose meanings can be offered as wrong ones, the best first. */
  private static others(words: Word[], library: { id: number }[]): Word[] {
    const columns = {
      charText: phrasesTable.charText,
      pinyinText: phrasesTable.pinyinText,
      definitions: phrasesTable.definitions,
    }
    const own = db
      .select(columns)
      .from(phrasesTable)
      .where(
        inArray(
          phrasesTable.id,
          listed(mapProp(shuffle(library).slice(0, OWN_SAMPLE), 'id')),
        ),
      )
      .all()
    const common = db
      .select({ ...columns, rank: phrasesTable.rank })
      .from(phrasesTable)
      .where(
        and(
          lte(phrasesTable.rank, COMMON_RANK),
          eq(phrasesTable.isRetired, false),
          isFromDictionary,
        ),
      )
      .all()
      .filter(({ definitions, rank }) => isUseful(definitions, rank))
    // the other new words come first, as these are what the user mixes up now
    return [...shuffle(words), ...shuffle(own), ...shuffle(common)]
      .map(({ charText, pinyinText, definitions }) => ({
        charText,
        pinyinText,
        definitions: mainDefinitions(definitions),
      }))
      .filter(({ definitions }) => definitions.length > 0)
  }

  private static wrongMeanings(word: Word, others: Word[]): string[][] {
    if (!word.definitions.length) return []
    const main = { ...word, definitions: mainDefinitions(word.definitions) }
    // a single verb among nouns would give itself away
    const sorted = others.toSorted(
      (a, b) =>
        Number(isVerb(b) === isVerb(main)) - Number(isVerb(a) === isVerb(main)),
    )
    const chosen: string[][] = []
    for (const { charText, definitions } of sorted) {
      if (chosen.length === WRONG) break
      const isClear =
        charText !== word.charText &&
        ![word.definitions, ...chosen].some((d) => shareMeaning(d, definitions))
      if (isClear) chosen.push(definitions)
    }
    return chosen.length === WRONG ? chosen : []
  }

  /** Looks up everything at once, and returns what belongs to a word. */
  private static newCharacters(
    words: Word[],
    texts: string[],
    userId: string,
  ): (word: Word) => Character[] {
    const met = new Set(
      ownWords(userId)
        .filter(({ isReviewed, isMarked }) => isReviewed || isMarked)
        .flatMap(({ charText }) => [...charText]),
    )
    const newIn = (word: Word) =>
      [...new Map(readingsIn(word).map((r) => [r.char, r])).values()]
        .filter(({ char }) => !met.has(char))
        .slice(0, MAX_NEW_CHARACTERS)
    const chars = [
      ...new Set(words.flatMap((word) => mapProp(newIn(word), 'char'))),
    ]
    if (!chars.length) return () => []

    const alike = CharacterOverviewService.lookalikes(chars, [
      ...new Set(texts.join('')),
    ])
    const parts = IntroductionService.parts([
      ...chars,
      ...[...alike.values()].flat(),
    ])
    const meanings = new Map(
      [
        ...IntroductionService.parts(
          [...parts.values()].flatMap((p) => p.direct),
        ),
      ].map(([char, { definition }]) => [char, describePart(definition)]),
    )
    const own = new Set(texts)
    return (word) =>
      newIn(word).map(({ char, pinyin }) => {
        const { direct = [], all = [] } = parts.get(char) ?? {}
        const lookalikes = (alike.get(char) ?? []).filter(
          (other) =>
            !word.charText.includes(other) &&
            !own.has(word.charText.replaceAll(char, other)),
        )
        return {
          char,
          pinyin,
          parts: realParts(direct).map((part) => ({
            char: part,
            definition: meanings.get(part) ?? '',
          })),
          wrongParts: isWhole(direct)
            ? chooseWrongParts(
                [char, ...direct, ...all],
                lookalikes.flatMap((other) => parts.get(other)?.direct ?? []),
              )
            : [],
          lookalikes:
            lookalikes.length < WRONG
              ? []
              : shuffle(lookalikes).slice(0, WRONG),
        }
      })
  }

  private static parts(chars: string[]) {
    const rows = db
      .select({
        char: characterComponentsTable.char,
        definition: characterComponentsTable.definition,
        direct: characterComponentsTable.decomposition,
        all: characterComponentsTable.allDecompositionItems,
      })
      .from(characterComponentsTable)
      .where(
        inArray(characterComponentsTable.char, listed([...new Set(chars)])),
      )
      .all()
    return new Map(rows.map(({ char, ...row }) => [char, row]))
  }
}
