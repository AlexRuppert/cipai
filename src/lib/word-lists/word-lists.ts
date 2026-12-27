/** Lists and sections together. */
export const MAX_LISTS = 200
/** In all lists of a user together. */
export const MAX_LIST_WORDS = 20_000

/** A word as it is in a list: the pinyin is empty while the reading is open. */
export interface ListWord {
  charText: string
  pinyinText: string
}

/** A list, or a section if it has a parent. */
export interface NamedList {
  id: number
  name: string
  parentId: number | null
}

/** Whether a word of a list means this entry. */
export const isSameWord = (listed: ListWord, entry: ListWord) =>
  listed.charText === entry.charText &&
  (!listed.pinyinText || listed.pinyinText === entry.pinyinText)

/** Finds what lists say about an entry, without looking through all of them each time. */
export function createWordIndex<T extends ListWord>(words: T[]) {
  const byText = Map.groupBy(words, ({ charText }) => charText)
  return (entry: ListWord): T[] =>
    (byText.get(entry.charText) ?? []).filter((word) => isSameWord(word, entry))
}

/** Such as "Textbook · Lesson 1". */
export const fullName = (name: string, parentName?: string | null) =>
  parentName ? `${parentName} · ${name}` : name

/** The full name of each list and section, by id. */
export function namesOf(lists: NamedList[]): Map<number, string> {
  const names = new Map(lists.map(({ id, name }) => [id, name]))
  return new Map(
    lists.map(({ id, name, parentId }) => [
      id,
      fullName(name, parentId === null ? null : names.get(parentId)),
    ]),
  )
}

/** Each list, followed by its sections. */
export function arrangeLists<T extends NamedList & { position: number }>(
  lists: T[],
): T[] {
  const sorted = lists.toSorted(
    (a, b) => a.position - b.position || a.id - b.id,
  )
  return sorted
    .filter(({ parentId }) => parentId === null)
    .flatMap((list) => [
      list,
      ...sorted.filter(({ parentId }) => parentId === list.id),
    ])
}

/** The section to go on with: the first with words that are not in the library. */
export const nextSection = <T extends { words: number; inLibrary: number }>(
  sections: T[],
): T | undefined =>
  sections.find(({ words, inLibrary }) => inLibrary < words) ?? sections[0]
