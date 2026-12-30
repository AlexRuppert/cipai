import { unique } from 'radashi'
import { getKey } from '@/lib/dictionary/dictionary'
import { isNote } from '@/lib/dictionary/meaning-text'

const VARIANT = /variant of |^erhua form of /
/** Names a word with the same meaning, unlike "see also" and "used in". */
const SAME_WORD =
  /^(\([^)]*\) )*(see (?!also\b)|same as |(also )?written |abbr\. (for|of) |erhua form of )|variant of /
/** 一点[yī diǎn] */
const WORD = /(\p{Script=Han}[^\s[\]]*)\[([^\]]+)\]/u

/**
 * The meanings of an entry, with those of the word that it refers to. Many entries only
 * say "erhua variant of 一点[yī diǎn]" or "see 的士[dī shì]", which explains nothing.
 * Characters with meanings of their own do not get those of a variant, as it is mostly old.
 */
export function followReferences(
  key: string,
  find: (key: string) => string[] | null,
  seen: string[] = [],
): string[] {
  const all = find(key) ?? []
  const own = all.filter((text) => !isNote(text))
  const notes = all.filter(isNote)
  const isCharacter = key.indexOf('-') === 1
  if ((own.length && isCharacter) || seen.includes(key)) return all

  const borrowed = notes
    .filter((note) => (own.length ? VARIANT : SAME_WORD).test(note))
    .flatMap((note) => {
      const [, hanzi, pinyin] = WORD.exec(note) ?? []
      return hanzi
        ? followReferences(getKey(hanzi, pinyin), find, [...seen, key])
        : []
    })
    .filter((text) => !isNote(text))
  return unique([...own, ...borrowed, ...notes])
}
