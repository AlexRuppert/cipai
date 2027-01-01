// Writes how the English words of our meanings are spoken, for the listening round for walking:
//   bun run scripts/english-signs.ts
// Only needed after the meanings of the dictionary changed a lot. The result is in version control.
import { spellEnglish } from '@/lib/speech/english/signs'
import { buildWords } from '@/seeding/build-words'

/** From misaki, the tool of the voice model, under the Apache License 2.0. */
const SOURCE =
  'https://raw.githubusercontent.com/hexgrad/misaki/fba1236595f2d2bf21d414ba6e57d25256afada3/misaki/data/'
const PATH = 'src/assets/data/english-signs.json'

type Signs = string | Record<string, string | null>
async function load(name: string) {
  const response = await fetch(SOURCE + name)
  if (!response.ok) throw new Error(`The server answered ${response.status}`)
  return Object.entries((await response.json()) as Record<string, Signs>)
}
const checked = await load('us_gold.json')
/** The others were not checked by a person. */
const all = new Map([...(await load('us_silver.json')), ...checked])

/** "use" is spoken differently as a noun and as a verb. */
function written(signs: Signs): string | undefined {
  if (typeof signs === 'string') return signs
  const usual = signs.NOUN ?? signs.DEFAULT ?? undefined
  const verb = signs.VERB ?? signs.DEFAULT ?? usual
  return usual === verb || !verb ? usual : `${usual ?? verb}|${verb}`
}

const used = new Map<string, string>()
function look(word: string) {
  const signs = all.get(word)
  const found = signs && written(signs)
  if (found) used.set(word, found)
  return found || undefined
}
for (const word of [
  'something',
  'somebody',
  'and',
  'so',
  'on',
  'especially',
  'versus',
])
  look(word)

let spoken = 0
const { phrases } = buildWords()
/** Word by word, as one that is missing would hide the others. */
function lookAll(text: string) {
  for (const word of text.match(/[\p{L}\p{M}'’]+/gu) ?? []) {
    spellEnglish(word, look)
    spellEnglish(`to ${word}`, look)
  }
}
for (const { definitions, example } of phrases) {
  for (const text of [...(definitions ?? []), example?.translation ?? ''])
    lookAll(text)
  if (spellEnglish(definitions?.[0] ?? '', look)) spoken++
}

// What AI translates can have any word. Those that the rules for endings find as well are left out.
for (const [word] of checked) {
  const usual = written(all.get(word)!)
  const byRules = spellEnglish(word, (other) =>
    other === word ? undefined : (used.get(other) ?? undefined),
  )
  if (/^[\p{L}'’]+$/u.test(word) && usual !== byRules) look(word)
}

const sorted = [...used].toSorted(([a], [b]) => (a < b ? -1 : 1))
await Bun.write(
  PATH,
  `${JSON.stringify(Object.fromEntries(sorted), null, 0)}\n`,
)
console.log(
  `${used.size} words; the first meaning of ${spoken} of ${phrases.length} entries can be said`,
)
