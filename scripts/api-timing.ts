// Times API requests on the test library, in an in-memory database:
// `bun run api:timing` or `bun run api:timing "/flashcards?limit=10"`.
// With --dictionary first, the full dictionary from dist/seeds is loaded too.
import '@/test/preload' // must stay first: selects the in-memory database
process.env.BETTER_AUTH_SECRET = crypto.randomUUID() // avoids a warning
const { app, createUser } = await import('@/test/api')
const { addTestWords, restoreTestLibrary } =
  await import('@/seeding/test-library')

const user = await createUser()
process.env.TEST_USERNAME = user.name
const args = Bun.argv.slice(2)
if (args[0] === '--dictionary') {
  args.shift()
  const { createAllPhrases } = await import('@/seeding/phrases')
  await createAllPhrases()
}
await addTestWords()
await restoreTestLibrary(user.id)

const RUNS = 30
// Git Bash turns a leading / into the path of its own folder.
const paths = args.map(
  (path) => `/${path.replace(/^[A-Z]:\/.*\//i, '').replace(/^\//, '')}`,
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
