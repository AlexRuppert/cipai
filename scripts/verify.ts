// Runs every static check and all tests in parallel. Prints one line per passing
// check and trimmed output for failures, to keep results short and readable.
const MAX_LINES = 60
const MAX_LINE_LENGTH = 400

const checks: Record<string, string[]> = {
  types: [
    'svelte-check',
    '--config',
    './svelte.config.js',
    '--tsconfig',
    './tsconfig.app.json',
    '--output',
    'machine',
    '--fail-on-warnings',
    '--incremental', // caches in .svelte-check, which is safe to delete
  ],
  'types (vite config)': ['tsc', '--noEmit', '-p', 'tsconfig.node.json'],
  lint: ['oxlint', '--format', 'unix', '--deny-warnings'],
  // the cache is in node_modules/.cache/prettier, which is safe to delete
  format: ['prettier', '--list-different', '--cache', '.'],
  // four are enough to halve the time, next to the other checks
  tests: ['bun', 'test', '--only-failures', '--parallel=4'],
  migrations: ['bun', 'run', 'scripts/check-migrations.ts'],
}

const hints: Record<string, string> = {
  format: 'Fix with: bun run format',
  migrations:
    'If the schema changed, run: bun run migration:generate, then review the SQL',
}

async function run(name: string, command: string[]) {
  const start = performance.now()
  const child = Bun.spawn(
    command[0] === 'bun' ? command : ['bun', 'x', '--no-install', ...command],
    {
      stdout: 'pipe',
      stderr: 'pipe',
      env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
    },
  )
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  const seconds = ((performance.now() - start) / 1000).toFixed(1)

  if (exitCode === 0) {
    console.log(`ok    ${name} (${seconds}s)`)
    return true
  }

  const lines = `${stdout}\n${stderr}`
    .split('\n')
    .map((line) => line.replace(/^\d{13} /, '').trimEnd())
    .map((line) =>
      line.length > MAX_LINE_LENGTH
        ? `${line.slice(0, MAX_LINE_LENGTH)}...`
        : line,
    )
    .filter((line) => line.length > 0)
  console.log(
    [
      `FAIL  ${name} (${seconds}s)`,
      ...lines.slice(0, MAX_LINES).map((line) => `      ${line}`),
      ...(lines.length > MAX_LINES
        ? [`      ... ${lines.length - MAX_LINES} more lines`]
        : []),
      ...(hints[name] ? [`      ${hints[name]}`] : []),
    ].join('\n'),
  )
  return false
}

const results = await Promise.all(
  Object.entries(checks).map(([name, command]) => run(name, command)),
)
process.exit(results.every(Boolean) ? 0 : 1)

export {}
