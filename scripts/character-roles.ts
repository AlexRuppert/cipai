// Writes which part of a character hints at its meaning and which at its sound:
//   bun run scripts/character-roles.ts
// Only needed to change them. The result is in version control.
import { isInFonts } from '@/lib/characters/parts'
import { normalizePinyin } from '@/lib/dictionary/pinyin'
import { allEntries } from 'chinese-lexicon'
import { writeFileSync } from 'node:fs'

/** Forms that some devices cannot show or that look the same as a usual one. */
const USUAL: Record<string, string> = { '⺼': '月', '⺮': '竹', '⻏': '阝' }

/** 讠|青 for 请: what hints at the meaning, then what hints at the sound. */
const roles = new Map<string, string>()
/** How the parts that hint at a sound are read, and what the others mean. */
const sounds: Record<string, string[]> = {}
const meanings: Record<string, string> = {}

for (const { simp, simpEtymology } of allEntries) {
  if (simp.length !== 1 || roles.has(simp)) continue
  const of = (role: string) =>
    (simpEtymology?.components ?? [])
      .filter(({ type }) => type === role)
      .map((part) => ({ ...part, char: USUAL[part.char] ?? part.char }))
      .filter(({ char }) => char !== simp && isInFonts(char))
  const meaning = of('meaning')
  const sound = of('sound').filter(({ pinyin }) => pinyin)
  if (!meaning.length && !sound.length) continue
  const join = (parts: { char: string }[]) =>
    [...new Set(parts.map(({ char }) => char))].join('')
  roles.set(simp, `${join(meaning)}|${join(sound)}`)
  for (const { char, definition } of meaning)
    meanings[char] ??= definition.split(';')[0]!.replaceAll(/[()]/g, '').trim()
  for (const { char, pinyin } of sound)
    sounds[char] ??= pinyin.split(/[;,]\s*/).map(normalizePinyin)
}

const path = 'src/assets/data/character-roles.json'
writeFileSync(
  path,
  `${JSON.stringify({
    // in one text, as the type checker would look at every property
    roles: [...roles].map(([char, parts]) => char + parts).join(' '),
    sounds,
    meanings,
  })}\n`,
)
console.log(`${roles.size} characters in ${path}`)
