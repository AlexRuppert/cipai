import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { allEntries } from 'chinese-lexicon'

import {
  createCharacter,
  createPhrase,
  mergeCharacterEntries,
  mergePhraseEntries,
} from '../src/seeding/seed-transform'

const outputDirectory = resolve(process.cwd(), 'dist/seeds')

mkdirSync(outputDirectory, { recursive: true })

const characterSeeds = mergeCharacterEntries(
  allEntries.filter((entry) => entry.simp.length === 1),
).map(createCharacter)

const phraseSeeds = mergePhraseEntries(allEntries).map(createPhrase)

writeFileSync(
  resolve(outputDirectory, 'characters.json'),
  `${JSON.stringify(characterSeeds)}\n`,
)
writeFileSync(
  resolve(outputDirectory, 'phrases.json'),
  `${JSON.stringify(phraseSeeds)}\n`,
)

console.log(
  `Generated ${characterSeeds.length} characters and ${phraseSeeds.length} phrases in ${outputDirectory}`,
)
