export abstract class DictionaryService {
  /*
  static lookupEntry(query: string | string[]): DictionaryEntry[] {
    let entries: DictionaryEntry[] = []
    if (typeof query === 'string') {
      query = [query]
    }
    entries = query.map((q) => getEntries(q)).flat()
    entries = DictionaryService.mergeDuplicates(entries)
    return entries
  }

  static lookupCharacters(query: string | string[]): Character[] {
    let entries = DictionaryService.lookupEntry(query)
    return entries.map((entry) => createCharacter(entry))
  }

  static lookupWords(query: string | string[]): Word[] {
    let entries = DictionaryService.lookupEntry(query)
    return entries.map((entry) => createWordFromDictionary(entry))
  }

  static searchDictionary(query: string): (Character | Word)[] {
    let entries = search(query, 50)
    entries = DictionaryService.mergeDuplicates(entries)
    //const characters = entries.map((entry) => createCharacter(entry))
    const words = entries
      .map((entry) => createWordFromDictionary(entry))
      .toSorted((a, b) => {
        if ((a.hsk ?? 0) !== (b.hsk ?? 0)) {
          return (a.hsk ?? 0) - (b.hsk ?? 0)
        }
        return (a.rank ?? 0) - (b.rank ?? 0)
      })

    return [...words]
  }*/
}
