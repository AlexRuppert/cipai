import { getKey } from '@/lib/dictionary/dictionary'
import { cleanExplanation } from '@/lib/dictionary/explanation'
import { findAgain } from '@/lib/dictionary/meanings'
import { newReadingOf } from '@/lib/dictionary/new-reading'
import { normalizePinyin, removePinyinToneMarks } from '@/lib/dictionary/pinyin'
import type {
  CharacterComponentDto,
  CharacterDto,
} from '@/server/api/dictionary/characters/characters.schema'
import { CharactersService } from '@/server/api/dictionary/characters/characters.service'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import { PhrasesService } from '@/server/api/dictionary/phrases/phrases.service'
import db from '@/server/db/connection'
import { isFromDictionary, UNRANKED } from '@/server/db/from-dictionary'
import { listed } from '@/server/db/listed'
import {
  characterComponentsTable,
  charactersTable,
  ORIGINAL_SOURCE,
  phrasesTable,
  readerTextsTable,
  wordListsTable,
  wordListWordsTable,
} from '@/server/db/schema'
import {
  aliasedTable,
  and,
  eq,
  inArray,
  isNotNull,
  isNull,
  notInArray,
  sql,
  type SQL,
} from 'drizzle-orm'
import { cluster, isEqual } from 'radashi'
import { changeReadingInLists, isUsed, moveUses } from './uses'

type Word = PhraseDto.Input.Post
type Entry = PhraseDto.Row.Select

/** What a new edition of the dictionary did to the entries that were there. */
export interface DictionaryUpdate {
  added: number
  /** With other meanings, another level or the like. */
  changed: number
  /** With another reading. */
  moved: number
  removed: number
  /** Words that the new edition lacks, but that something needs. */
  kept: string[]
}

/** Readings that the ready-made lists had wrong at first. */
const WRONG_IN_LISTS = [
  { list: 'HSK 2', charText: '别', wrong: 'bie4', right: 'bie2' },
  { list: 'HSK 4', charText: '弹', wrong: 'dan4', right: 'tan2' },
]

const keyOf = ({ charText, pinyinText }: Word) => getKey(charText, pinyinText)

/** What tells an entry from others, without its texts. */
const names = {
  id: phrasesTable.id,
  key: phrasesTable.key,
  charText: phrasesTable.charText,
  pinyinText: phrasesTable.pinyinText,
}

/**
 * Brings the entries to a new edition, which has `words` and no others. Cards, marks and
 * lists stay, and so does what AI added and people corrected. Each step is complete in itself,
 * so an update that was interrupted can be run again. Then it changes nothing more.
 */
export async function updateDictionary(
  words: Word[],
): Promise<DictionaryUpdate> {
  /** Entries of the dictionary that are not in the new edition. */
  const isGone = and(
    isFromDictionary,
    notInArray(phrasesTable.key, listed(words.map(keyOf))),
  )!
  const moved = moveReadings(words, isGone)
  const { added, changed } = await refreshEntries(words)
  correctReadyMadeLists()
  followChoices()
  const { removed, kept } = removeDropped(isGone)
  // which happens at the next visit
  if (moved + added + changed + removed > 0)
    db.update(readerTextsTable).set({ pinyin: null }).run()
  return { added, changed, moved, removed, kept }
}

/** An entry whose reading is corrected stays the same one, as cards refer to its id. */
function moveReadings(words: Word[], isGone: SQL): number {
  return db.transaction((tx) => {
    const gone = tx.select(names).from(phrasesTable).where(isGone).all()
    const texts = new Set(gone.map(({ charText }) => charText))
    const readings = Map.groupBy(
      words.filter(({ charText }) => texts.has(charText)),
      ({ charText }) => charText,
    )
    let moved = 0
    for (const entry of gone) {
      const pinyinText = newReadingOf(
        entry,
        (readings.get(entry.charText) ?? []).map((word) =>
          normalizePinyin(word.pinyinText),
        ),
      )
      if (!pinyinText) continue
      const key = getKey(entry.charText, pinyinText)
      const present = tx
        .select(names)
        .from(phrasesTable)
        .where(eq(phrasesTable.key, key))
        .get()
      let isMoved = true
      if (present) isMoved = moveUses(tx, entry, present)
      else
        tx.update(phrasesTable)
          .set({
            key,
            pinyinText,
            pinyinTextNoTones: removePinyinToneMarks(pinyinText) ?? '',
          })
          .where(eq(phrasesTable.id, entry.id))
          .run()
      if (changeReadingInLists(tx, entry, pinyinText) || isMoved) moved++
    }
    return moved
  })
}

/** Adds what is missing and brings the rest up to date. */
export async function refreshEntries(
  words: Word[],
): Promise<Pick<DictionaryUpdate, 'added' | 'changed'>> {
  let added = 0
  let changed = 0
  for (const some of cluster(words, 500)) {
    const missing = db.transaction((tx) => {
      const present = new Map(
        tx
          .select()
          .from(phrasesTable)
          .where(inArray(phrasesTable.key, listed(some.map(keyOf))))
          .all()
          .map((entry) => [entry.key, entry]),
      )
      return some.filter((word) => {
        const entry = present.get(keyOf(word))
        if (!entry) return true
        const changes = changesOf(entry, word)
        if (!changes) return false
        tx.update(phrasesTable)
          .set(changes)
          .where(eq(phrasesTable.id, entry.id))
          .run()
        changed++
        return false
      })
    })
    await PhrasesService.addPhrases(missing)
    added += missing.length
  }
  return { added, changed }
}

/** An entry as the dictionary has it, before its contents. */
const BLANK = {
  source: ORIGINAL_SOURCE,
  isRetired: false,
  isCorrected: false,
  exampleCharText: '',
  examplePinyinText: '',
  exampleTranslation: '',
  explanation: null,
  exampleExplanation: null,
} satisfies Partial<Entry>

function changesOf(present: Entry, word: Word): Partial<Entry> | undefined {
  // what was deleted while a card needed it starts again
  const blank = present.isRetired ? BLANK : {}
  const entry = { ...present, ...blank }
  const isOriginal = entry.source === ORIGINAL_SOURCE
  // see `isFromDictionary`; the others were written by AI or users
  const isKnown = isOriginal || entry.rank < UNRANKED
  const isOpen = isKnown && !entry.isCorrected
  const { example } = word
  const next: Partial<Entry> = {
    ...blank,
    hsk: word.hsk ?? UNRANKED,
    partsOfSpeech: word.partsOfSpeech ?? null,
    ...(isKnown && { rank: word.rank ?? UNRANKED }),
    ...(isOpen &&
      word.definitions?.length && { definitions: word.definitions }),
    // where the dictionary says nothing, it may be from AI; null says that the word needs none
    ...(isOpen &&
      (isOriginal || word.measureWord !== undefined) && {
        measureWord: word.measureWord ?? null,
      }),
    // once AI adds an example, the entry is not original any more
    ...(isOpen &&
      example &&
      (isOriginal || !entry.exampleCharText) && {
        exampleCharText: example.charText,
        examplePinyinText: normalizePinyin(example.pinyinText),
        exampleTranslation: example.translation,
      }),
  }
  const changes = Object.entries(next).filter(
    ([name, value]) => !isEqual(present[name as keyof Entry], value),
  )
  return changes.length ? Object.fromEntries(changes) : undefined
}

/** Also the cards and marks of the users who have these lists. */
function correctReadyMadeLists() {
  const parents = aliasedTable(wordListsTable, 'parents')
  db.transaction((tx) => {
    for (const { list, charText, wrong, right } of WRONG_IN_LISTS) {
      const find = (pinyinText: string) =>
        tx
          .select(names)
          .from(phrasesTable)
          .where(eq(phrasesTable.key, getKey(charText, pinyinText)))
          .get()
      const from = find(wrong)
      const to = find(right)
      if (!from || !to) continue
      const lists = tx
        .select({ id: wordListsTable.id, userId: wordListsTable.userId })
        .from(wordListWordsTable)
        .innerJoin(
          wordListsTable,
          eq(wordListWordsTable.listId, wordListsTable.id),
        )
        .leftJoin(parents, eq(wordListsTable.parentId, parents.id))
        .where(
          and(
            eq(wordListWordsTable.charText, charText),
            eq(wordListWordsTable.pinyinText, wrong),
            eq(sql`coalesce(${parents.name}, ${wordListsTable.name})`, list),
          ),
        )
        .all()
      if (!lists.length) continue
      moveUses(
        tx,
        from,
        to,
        lists.map(({ userId }) => userId),
      )
      changeReadingInLists(
        tx,
        from,
        right,
        lists.map(({ id }) => id),
      )
    }
  })
}

/** The meanings that AI picked, as the entries have them now. */
function followChoices() {
  db.transaction((tx) => {
    const entries = tx
      .select({
        id: phrasesTable.id,
        definitions: phrasesTable.definitions,
        explanation: phrasesTable.explanation,
      })
      .from(phrasesTable)
      .where(isNotNull(phrasesTable.explanation))
      .all()
    for (const { id, definitions, explanation } of entries) {
      const picked = explanation?.mainMeanings
      if (!picked) continue
      const mainMeanings = findAgain(picked, definitions)
      if (isEqual(mainMeanings, picked)) continue
      tx.update(phrasesTable)
        .set({
          explanation: cleanExplanation({ ...explanation, mainMeanings }),
        })
        .where(eq(phrasesTable.id, id))
        .run()
    }
  })
}

/** Removes what the new edition lacks, unless something needs it or people or AI wrote about it. */
function removeDropped(
  isGone: SQL,
): Pick<DictionaryUpdate, 'removed' | 'kept'> {
  return db.transaction((tx) => {
    let removed = 0
    const kept: string[] = []
    const dropped = tx
      .select({
        ...names,
        hsk: phrasesTable.hsk,
        isOwn: sql<number>`${phrasesTable.source} = ${ORIGINAL_SOURCE} AND NOT ${phrasesTable.isCorrected}
          AND ${phrasesTable.explanation} IS NULL`,
      })
      .from(phrasesTable)
      .where(isGone)
      .all()
    for (const entry of dropped) {
      const isEntry = eq(phrasesTable.id, entry.id)
      if (entry.isOwn && !isUsed(tx, entry)) {
        tx.delete(phrasesTable).where(isEntry).run()
        removed++
        continue
      }
      kept.push(`${entry.charText} ${entry.pinyinText}`)
      // all words of the syllabus are in the new edition
      if (entry.hsk !== UNRANKED)
        tx.update(phrasesTable).set({ hsk: UNRANKED }).where(isEntry).run()
    }
    return { removed, kept }
  })
}

/**
 * The same for characters. A reading that is gone stays if AI wrote a memory aid or word family
 * for it.
 */
export async function updateCharacters(
  characters: CharacterDto.Input.Post[],
  components: CharacterComponentDto.Input.Post[],
): Promise<{ characters: number; removed: number }> {
  await CharactersService.addCharacters(characters, true)
  await CharactersService.addCharacterComponents(components)
  const keys = characters.map(({ char, pinyin }) =>
    CharactersService.getKey(char, pinyin),
  )
  const removed = db
    .delete(charactersTable)
    .where(
      and(
        notInArray(charactersTable.key, listed(keys)),
        isNull(charactersTable.memoryAid),
        isNull(charactersTable.wordFamily),
      ),
    )
    .returning({ id: charactersTable.id })
    .all()
  db.delete(characterComponentsTable)
    .where(
      notInArray(
        characterComponentsTable.char,
        listed(components.map(({ char }) => char)),
      ),
    )
    .run()
  return { characters: characters.length, removed: removed.length }
}
