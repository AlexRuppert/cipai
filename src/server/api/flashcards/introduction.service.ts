import {
  chooseWrongParts,
  describePart,
  isWhole,
  realParts,
} from '@/lib/characters/parts'
import {
  findRelatives,
  isSameForm,
  soundPart,
  type MetCharacter,
} from '@/lib/characters/roles'
import { mainFirst, mainMeanings } from '@/lib/dictionary/meanings'
import { shareMeaning } from '@/lib/dictionary/synonyms'
import type { Explanation } from '@/lib/dictionary/explanation'
import { confusedFirst, confusedTexts } from '@/lib/mix-ups/mix-ups'
import { hasReading, readingsIn } from '@/lib/suggestions/shared-characters'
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
import { partMeaning, rolesOf } from '../characters/character-roles'
import { mapProp } from '../collection'
import { TrainingService } from '../training/training.service'
import type { FlashcardDto } from './flashcards.schema'
import { ownTexts, ownWords, type LibraryWord } from './own-words'

const WRONG = 3
/** More at once would be too much to remember. */
const MAX_NEW_CHARACTERS = 2
const MAX_RELATED = 2
/** Longer entries are sentences, which are no answer to choose at a glance. */
const MAX_LENGTH = 4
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
  explanation?: Explanation | null
}

/** To compare how words sound. */
const soundOf = ({ pinyinText }: Pick<Word, 'pinyinText'>) =>
  pinyinText.toLowerCase().replaceAll(/\s/g, '')

const isVerb = ({ definitions }: Word) => definitions[0]!.startsWith('to ')

/** What helps the user to get to know new words before they are asked for the first time. */
export abstract class IntroductionService {
  static choose(
    { ids, isPractice = false }: FlashcardDto.Input.Introductions,
    userId: string,
  ): Introductions {
    const words = db
      .select({
        id: flashcardsTable.id,
        charText: phrasesTable.charText,
        pinyinText: phrasesTable.pinyinText,
        definitions: phrasesTable.definitions,
        explanation: phrasesTable.explanation,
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
    const confusedWith = confusedTexts(TrainingService.mixUps(userId))
    const confused = IntroductionService.confused(words, confusedWith)
    const others = IntroductionService.others(words, library)
    const metWords = isPractice
      ? []
      : ownWords(userId).filter(
          ({ isReviewed, isMarked }) => isReviewed || isMarked,
        )
    const met = new Set(metWords.flatMap(({ charText }) => [...charText]))
    const metCharacters = metWords.flatMap(readingsIn)
    const characters = IntroductionService.charactersToAsk(
      words,
      mapProp(library, 'charText'),
      met,
      metCharacters,
      confusedWith,
    )
    const related = IntroductionService.related(words, metWords)
    return words.map((word) => ({
      id: word.id,
      wrongWords: IntroductionService.wrongWords(word, confused(word), others),
      related: related(word),
      isGuessable: [...word.charText].every((char) => met.has(char)),
      characters: characters(word),
    }))
  }

  /** Looks up everything at once, and returns what belongs to a word. */
  private static related(
    words: Word[],
    met: LibraryWord[],
  ): (word: Word) => Word[] {
    const found = words.map((word) => {
      const readings = readingsIn(word)
      // the best known come first
      const fitting = met.filter(
        (other) =>
          other.charText !== word.charText &&
          other.charText.length <= MAX_LENGTH &&
          readings.some(
            ({ char, pinyin }) =>
              other.charText.includes(char) && hasReading(other, char, pinyin),
          ),
      )
      return { word, ids: mapProp(fitting.slice(0, MAX_RELATED), 'id') }
    })
    const ids = [...new Set(found.flatMap((entry) => entry.ids))]
    if (!ids.length) return () => []
    const rows = db
      .select({
        id: phrasesTable.id,
        charText: phrasesTable.charText,
        pinyinText: phrasesTable.pinyinText,
        definitions: phrasesTable.definitions,
        explanation: phrasesTable.explanation,
      })
      .from(phrasesTable)
      .where(inArray(phrasesTable.id, listed(ids)))
      .all()
    const byId = new Map(
      rows.map(({ id, charText, pinyinText, ...meanings }) => [
        id,
        { charText, pinyinText, definitions: mainFirst(meanings) },
      ]),
    )
    const idsOf = new Map(found.map((entry) => [entry.word, entry.ids]))
    return (word) => (idsOf.get(word) ?? []).flatMap((id) => byId.get(id) ?? [])
  }

  /** Looks up everything at once, and returns what the user confused with a word. */
  private static confused(
    words: Word[],
    confusedWith: (text: string) => string[],
  ): (word: Word) => Word[] {
    const texts = [
      ...new Set(words.flatMap(({ charText }) => confusedWith(charText))),
    ]
    if (!texts.length) return () => []
    const found = db
      .select({
        charText: phrasesTable.charText,
        pinyinText: phrasesTable.pinyinText,
        definitions: phrasesTable.definitions,
        explanation: phrasesTable.explanation,
      })
      .from(phrasesTable)
      .where(
        and(
          inArray(phrasesTable.charText, listed(texts)),
          eq(phrasesTable.isRetired, false),
        ),
      )
      .orderBy(phrasesTable.rank)
      .all()
    const byText = Map.groupBy(
      IntroductionService.answers(found),
      ({ charText }) => charText,
    )
    return ({ charText }) =>
      confusedWith(charText).flatMap((text) => byText.get(text) ?? [])
  }

  /** Words that can be offered as wrong ones, the best first. */
  private static others(words: Word[], library: { id: number }[]): Word[] {
    const columns = {
      charText: phrasesTable.charText,
      pinyinText: phrasesTable.pinyinText,
      definitions: phrasesTable.definitions,
      explanation: phrasesTable.explanation,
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
    return IntroductionService.answers([
      ...shuffle(words),
      ...shuffle(own),
      ...shuffle(common),
    ])
  }

  /** Those that are short enough to choose, with what they usually mean. */
  private static answers(words: Word[]): Word[] {
    return words
      .map(({ charText, pinyinText, ...meanings }) => ({
        charText,
        pinyinText,
        definitions: mainMeanings(meanings),
      }))
      .filter(
        ({ charText, definitions }) =>
          definitions.length > 0 && charText.length <= MAX_LENGTH,
      )
  }

  private static wrongWords(
    word: Word,
    /** By the user, who has to tell them apart. */
    confused: Word[],
    others: Word[],
  ): Word[] {
    if (!word.definitions.length) return []
    const main = { ...word, definitions: mainMeanings(word) }
    // a single verb among nouns would give itself away, and so would a single long word
    const likeness = (other: Word) =>
      Number(isVerb(other) === isVerb(main)) * 2 +
      Number(other.charText.length === word.charText.length)
    const chosen: Word[] = []
    const sorted = others.toSorted((a, b) => likeness(b) - likeness(a))
    for (const other of [...confused, ...sorted]) {
      if (chosen.length === WRONG) break
      const isClear = [word, ...chosen].every(
        (taken) =>
          taken.charText !== other.charText &&
          soundOf(taken) !== soundOf(other) &&
          !shareMeaning(taken.definitions, other.definitions),
      )
      if (isClear) chosen.push(other)
    }
    return chosen.length === WRONG ? chosen : []
  }

  /** Looks up everything at once, and returns what belongs to a word. */
  private static charactersToAsk(
    words: Word[],
    texts: string[],
    /** The characters to leave out. */
    met: ReadonlySet<string>,
    /** The same with their readings, the best known first. */
    metCharacters: MetCharacter[],
    confusedWith: (text: string) => string[],
  ): (word: Word) => Character[] {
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
        const described = realParts(direct).map((part) => ({
          char: part,
          definition: meanings.get(part) ?? '',
        }))
        return {
          char,
          pinyin,
          parts: described,
          roles: IntroductionService.roles({ char, pinyin }, described),
          relatives: findRelatives({ char, pinyin }, metCharacters, rolesOf),
          wrongParts: isWhole(direct)
            ? chooseWrongParts(
                [char, ...direct, ...all],
                lookalikes.flatMap((other) => parts.get(other)?.direct ?? []),
              )
            : [],
          lookalikes:
            lookalikes.length < WRONG
              ? []
              : confusedFirst(
                  confusedWith(char).filter((other) =>
                    lookalikes.includes(other),
                  ),
                  shuffle(lookalikes),
                ).slice(0, WRONG),
        }
      })
  }

  /**
   * The parts that hint at the meaning and the sound, if there are both. Otherwise all parts,
   * with the role of those that have one.
   */
  private static roles(
    { char, pinyin }: MetCharacter,
    parts: Character['parts'],
  ): Character['roles'] {
    const { meaning } = rolesOf(char)
    const sound = soundPart(char, pinyin, rolesOf)
    const asMeaning = (part: string) => ({
      char: part,
      role: 'meaning' as const,
      pinyin: null,
      definition: partMeaning(part),
    })
    const asSound = sound && {
      char: sound.char,
      role: 'sound' as const,
      pinyin: sound.pinyin,
      definition: '',
    }
    if (meaning.length && asSound) return [...meaning.map(asMeaning), asSound]
    return parts.map((part) => {
      if (asSound && isSameForm(part.char, asSound.char)) return asSound
      if (meaning.some((other) => isSameForm(other, part.char)))
        return asMeaning(part.char)
      return { ...part, role: null, pinyin: null }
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
