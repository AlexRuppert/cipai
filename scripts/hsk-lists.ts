// Writes the words of the ready-made HSK lists, the most frequent first:
//   bun run scripts/hsk-lists.ts
// Only needed to change them. The result is in version control.
import { getKey } from '@/lib/dictionary/dictionary'
import { EXTRA_ENTRIES } from '@/seeding/extra-entries'
import {
  createPhrase,
  mergePhraseEntries,
  rankByFrequency,
} from '@/seeding/seed-transform'
import { allEntries } from 'chinese-lexicon'
import { writeFileSync } from 'node:fs'

const SOURCE =
  'https://raw.githubusercontent.com/drkameleon/complete-hsk-vocabulary/ca50123cd46c251820c2969a9657879a550df292/wordlists/exclusive/newest'
const LEVELS = [1, 2, 3, 4]

/** Where the most frequent reading in the dictionary is not the one to learn. Checked by hand. */
const READINGS: Record<string, string> = {
  多少: 'duo1shao5',
  起来: 'qi3lai5',
  长: 'chang2',
  中: 'zhong1',
  脏: 'zang1',
  强: 'qiang2',
  生意: 'sheng1yi5',
  咳: 'ke2',
  待: 'dai1',
  数: 'shu3',
  量: 'liang2',
}

const merged = mergePhraseEntries(allEntries)
const ranks = rankByFrequency(merged)
const entries = [
  ...merged.map((entry) => createPhrase(entry, ranks.get(entry))),
  ...EXTRA_ENTRIES,
]
const byText = Map.groupBy(entries, ({ charText }) => charText)
const rankOf = ({ rank }: { rank?: number }) => rank ?? Infinity

async function loadLevel(level: number): Promise<string[]> {
  const response = await fetch(`${SOURCE}/${level}.json`)
  if (!response.ok) throw new Error(`Level ${level}: ${response.status}`)
  const words = (await response.json()) as { simplified: string }[]
  return words
    .map(({ simplified: text }) => {
      const [first, ...others] = (byText.get(text) ?? []).toSorted(
        (a, b) => rankOf(a) - rankOf(b),
      )
      if (!first) throw new Error(`Not in the dictionary: ${text}`)
      const wanted = READINGS[text]
      const entry = wanted
        ? [first, ...others].find(
            ({ pinyinText }) =>
              getKey(text, pinyinText) === getKey(text, wanted),
          )
        : first
      if (!entry) throw new Error(`No such reading: ${text} ${wanted}`)
      // the frequency of the word, because that of each reading is only a guess
      return { word: `${text} ${entry.pinyinText}`, rank: rankOf(first) }
    })
    .sort((a, b) => a.rank - b.rank)
    .map(({ word }) => word)
}

const levels = await Promise.all(LEVELS.map(loadLevel))
writeFileSync(
  'src/assets/data/hsk/words.json',
  `${JSON.stringify(Object.fromEntries(LEVELS.map((level, i) => [level, levels[i]])), null, 1)}\n`,
)
console.log(
  levels.map((words, i) => `HSK ${LEVELS[i]}: ${words.length}`).join('\n'),
)
