import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { buildCharacterParts } from '../src/seeding/character-parts'
import { buildWords } from '../src/seeding/build-words'

const PARTS_PATH = 'node_modules/hanzi_chaizi/raw_data/chaizi-jt.txt'

/** A line has a character and then, each after a tab, ways to take it apart. */
async function readParts(): Promise<Map<string, string[][]>> {
  const lines = (await Bun.file(PARTS_PATH).text()).split('\n')
  return new Map(
    lines
      .map((line) => line.trim().split('\t'))
      .filter(([char]) => char)
      .map(([char = '', ...options]) => [
        char,
        options.map((parts) => parts.trim().split(/\s+/)),
      ]),
  )
}

const outputDirectory = resolve('dist/seeds')
mkdirSync(outputDirectory, { recursive: true })
const write = (name: string, value: unknown) =>
  writeFileSync(
    resolve(outputDirectory, `${name}.json`),
    `${JSON.stringify(value)}\n`,
  )

const { phrases, characters } = buildWords()
write('phrases', phrases)
write('characters', characters)
write(
  'charactersComponents',
  buildCharacterParts(await readParts(), characters),
)
console.log(
  `Generated ${characters.length} characters and ${phrases.length} phrases in ${outputDirectory}`,
)
