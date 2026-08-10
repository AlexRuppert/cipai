import { createCharacter } from '@/lib/dictionary/character'
//@ts-ignore
import { allEntries } from 'chinese-lexicon'
import { unique } from 'radashi'

export function initializeCharacters() {
  const all = allEntries
  let characters = all
    .filter((entry: any) => entry.simp.length === 1)
    .map(createCharacter)

  let components = characters.map((c: any) => c.components).flat()
  console.log(characters.length)
  console.log(components.length)
  console.log(unique(components.map((c: any) => c.key)).length)
  return characters
}
