// Fails when the Drizzle schema has changes without a generated migration. Generates
// into a temporary copy, so the project's migrations are never touched.
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const directory = mkdtempSync(join(tmpdir(), 'cipai-migrations-'))
try {
  cpSync('drizzle/migrations', directory, { recursive: true })
  const before = readdirSync(directory).length

  const child = Bun.spawnSync(
    [
      'bun',
      'x',
      '--no-install',
      '--bun',
      'drizzle-kit',
      'generate',
      '--dialect=sqlite',
      '--schema=./src/server/db/schema.ts',
      `--out=${directory.replaceAll('\\', '/')}`,
    ],
    { stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' },
  )
  const output = `${child.stdout}\n${child.stderr}`

  // drizzle-kit may ask about renames instead of generating, so require its
  // explicit confirmation rather than only looking for new files.
  const inSync =
    child.exitCode === 0 &&
    readdirSync(directory).length === before &&
    output.includes('No schema changes')
  if (!inSync) {
    console.log(output)
    process.exitCode = 1
  }
} finally {
  rmSync(directory, { recursive: true, force: true })
}
