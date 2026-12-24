import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { allEntries } from 'chinese-lexicon'
import { unique } from 'radashi'
import {
  createCharacter,
  createPhrase,
  mergePhraseEntries,
  rankByFrequency,
} from '../src/seeding/seed-transform'

const CHARACTER_MULTIREADINGS_PATH = resolve(
  process.cwd(),
  'src/assets/data/character-readings.json',
)

const CHARACTER_COMPONENTS_PATH = resolve(
  process.cwd(),
  'node_modules/hanzi_chaizi/raw_data/chaizi-jt.txt',
)

type CharacterReading = {
  pinyin: string
  definition?: string
  en?: string
}

type CharacterSeedInfo = {
  char: string
  pinyin: string
  definition: string
}

type CharacterComponentSeed = {
  char: string
  pinyin: string
  definition: string
  decomposition: string[]
  allDecompositionItems: string[]
}

const outputDirectory = resolve(process.cwd(), 'dist/seeds')
mkdirSync(outputDirectory, { recursive: true })

const characterMultiReadingsData = new Map<
  string,
  { readings?: CharacterReading[] }
>(
  Object.entries(
    (await Bun.file(CHARACTER_MULTIREADINGS_PATH).json()) as Record<
      string,
      { readings?: CharacterReading[] }
    >,
  ),
)

async function readCharacterComponents(filePath: string) {
  const data: Record<string, string[][]> = {}

  for (const line of (await Bun.file(filePath).text()).split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue

    const [key, ...items] = trimmed.split('\t')
    data[key] = items.map((item) => item.trim().split(/\s+/).filter(Boolean))
  }

  return data
}

function lookupComponentItem(char: string): CharacterSeedInfo | null {
  const reading = characterMultiReadingsData.get(char)?.readings?.[0]
  if (reading) {
    return {
      char,
      pinyin: reading.pinyin,
      definition: reading.definition ?? reading.en ?? '',
    }
  }

  const seed = characterSeeds.find((entry) => entry.char === char)
  if (!seed) return null

  return {
    char,
    pinyin: seed.pinyin,
    definition: seed.definitions[0] ?? '',
  }
}

function pickDecomposition(char: string, decompositions: string[][]): string[] {
  const [primary, secondary] = decompositions

  if (secondary && !secondary.includes(char)) {
    return secondary
  }

  return primary ?? []
}

function buildComponentSeed(
  char: string,
  decomposition: string[],
): CharacterComponentSeed {
  const info = lookupComponentItem(char)

  return {
    char,
    pinyin: info?.pinyin ?? '',
    definition: info?.definition ?? '',
    decomposition,
    allDecompositionItems: [],
  }
}

function insertAllSubComponents(components: CharacterComponentSeed[]) {
  const positionByChar = new Map(
    components.map((component, index) => [component.char, index]),
  )

  function getSubComponents(chars: string[]): string[] {
    if (chars.length === 0) return []

    const subComponents = unique(
      chars
        .map((char) => positionByChar.get(char))
        .filter((position) => position !== undefined)
        .sort((a, b) => a - b)
        .flatMap((position) => components[position].decomposition)
        .filter((component) => !chars.includes(component)),
    )

    return [...chars, ...getSubComponents(subComponents)]
  }

  for (const component of components) {
    component.allDecompositionItems = getSubComponents(component.decomposition)
  }

  return components
}

function writeSeedFile(fileName: string, value: unknown) {
  writeFileSync(
    resolve(outputDirectory, fileName),
    `${JSON.stringify(value)}\n`,
  )
}

const characterSeeds = mergePhraseEntries(
  allEntries.filter((entry) => entry.simp.length === 1),
).map(createCharacter)

const characterComponentData = await readCharacterComponents(
  CHARACTER_COMPONENTS_PATH,
)

const characterComponentByChar = new Map<string, CharacterComponentSeed>()

for (const [char, decompositions] of Object.entries(characterComponentData)) {
  const decomposition = unique(pickDecomposition(char, decompositions)).filter(
    (item) => item !== char,
  )

  for (const component of decomposition.filter(
    (item) => !characterComponentData[item],
  )) {
    characterComponentByChar.set(component, buildComponentSeed(component, []))
  }

  characterComponentByChar.set(char, buildComponentSeed(char, decomposition))
}

const characterComponentSeed = insertAllSubComponents([
  ...characterComponentByChar.values(),
])
const phraseEntries = mergePhraseEntries(allEntries)
const phraseRanks = rankByFrequency(phraseEntries)
const phraseSeeds = phraseEntries.map((entry) =>
  createPhrase(entry, phraseRanks.get(entry)),
)

writeSeedFile('characters.json', characterSeeds)
writeSeedFile('charactersComponents.json', characterComponentSeed)
writeSeedFile('phrases.json', phraseSeeds)

console.log(
  `Generated ${characterSeeds.length} characters and ${phraseSeeds.length} phrases in ${outputDirectory}`,
)
