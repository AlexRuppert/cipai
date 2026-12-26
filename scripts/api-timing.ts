// Times API requests on the test library, in an in-memory database:
// `bun run api:timing` or `bun run api:timing "/flashcards?limit=10"`.
// --dictionary also loads the full dictionary from dist/seeds. --large-library does so too
// and marks its 4,000 most frequent words as known, to see how a request scales.
// --lists adds a word list with 2,000 words in 20 sections.
import '@/test/preload' // must stay first: selects the in-memory database
process.env.BETTER_AUTH_SECRET = crypto.randomUUID() // avoids a warning
const { app, createUser } = await import('@/test/api')
const { addTestWords, restoreTestLibrary } =
  await import('@/seeding/test-library')

const user = await createUser()
process.env.TEST_USERNAME = user.name
const isFlag = (arg: string) => arg.startsWith('--')
const flags = Bun.argv.slice(2).filter(isFlag)
const args = Bun.argv.slice(2).filter((arg) => !isFlag(arg))
const isLarge = flags.includes('--large-library')
if (isLarge || flags.includes('--dictionary')) {
  const { createAllPhrases } = await import('@/seeding/phrases')
  const { createAllCharacters } = await import('@/seeding/characters')
  await Promise.all([createAllPhrases(), createAllCharacters()])
}
await addTestWords()
await restoreTestLibrary(user.id)
if (isLarge) {
  const { addLargeLibrary } = await import('@/test/large-library')
  await addLargeLibrary(user)
}
if (flags.includes('--lists')) {
  const { default: db } = await import('@/server/db/connection')
  const { phrasesTable } = await import('@/server/db/schema')
  const { charText, pinyinText } = phrasesTable
  const known = db.select({ charText, pinyinText }).from(phrasesTable).all()
  const { status } = await user.request('POST', '/word-lists', {
    name: 'Large',
    words: Array.from({ length: 2000 }, (_, i) => ({
      ...(known[i] ?? { charText: `词${i}` }),
      section: `Section ${i % 20}`,
    })),
  })
  if (status !== 200) throw new Error(`The list was not saved: ${status}`)
}

const RUNS = 30
// Git Bash turns a leading / into the path of its own folder.
const paths = args.map(
  (path) =>
    `/${path.replace(/^[A-Z]:\/Program Files\/Git\//i, '').replace(/^\//, '')}`,
)
for (const path of paths.length
  ? paths
  : ['/flashcards', '/flashcards/scheduled?dueInDays=7', '/tags']) {
  const times: number[] = []
  let status = 0
  let bytes = 0
  for (let run = 0; run < RUNS; run++) {
    const start = performance.now()
    const response = await app.handle(
      new Request(`http://localhost/api${path}`, {
        headers: { cookie: user.cookie, 'accept-encoding': 'gzip' },
      }),
    )
    bytes = (await response.arrayBuffer()).byteLength
    times.push(performance.now() - start)
    status = response.status
  }
  const median = times.toSorted((a, b) => a - b)[RUNS / 2]!
  console.log(`${status}  ${median.toFixed(1)} ms  ${bytes} B  ${path}`)
}
process.exit()
