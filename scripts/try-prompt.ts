// Sends one real request with a prompt from llm/system-prompts, to judge its answer:
//   bun run ai:try explain-word '{"word":"知道","pinyin":"zhi1dao4","meanings":["to know"],"missing":[]}'
// For a prompt about an image, give a PNG file instead of the JSON:
//   bun run ai:try read-drawing --image drawing.png
// Costs tokens, so it asks once per start and reuses the answer until the prompt or input changes.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { requestJson } from '@/lib/llm/deepseek'
import { withTextHelp } from '@/lib/llm/text-help-prompt'
import { withTypes } from '@/lib/llm/with-types'

const PROMPTS = 'llm/system-prompts'
const ANSWERS = join('node_modules', '.cache', 'ai')
// as much as the longest answer, a round of mixed practice, may take
const MAX_TOKENS = 9000

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { image: { type: 'string' } },
})
const [action, input = '', ...rest] = positionals
if (!action || !input === !values.image || rest.length)
  fail(
    `Use: bun run ai:try <name of a prompt in ${PROMPTS}> '<input as JSON>', or --image <PNG file>`,
  )
if (input) {
  try {
    JSON.parse(input)
  } catch {
    fail(`The input is not JSON: ${input}`)
  }
}

async function readImage(path: string): Promise<string> {
  const file = Bun.file(path)
  if (!(await file.exists())) fail(`There is no file ${path}.`)
  const data = Buffer.from(await file.arrayBuffer()).toString('base64')
  return `data:image/png;base64,${data}`
}
const image = values.image ? await readImage(values.image) : undefined
async function readPart(name: string) {
  const [types, instructions] = ['ts', 'md'].map((extension) =>
    Bun.file(join(PROMPTS, `${name}.${extension}`)),
  )
  if (!(await types.exists()) || !(await instructions.exists()))
    fail(`There is no prompt ${name} in ${PROMPTS}.`)
  return { types: await types.text(), instructions: await instructions.text() }
}
const part = await readPart(action)
// as in systemPrompts.ts
const prompt = ['write-text', 'prepare-text'].includes(action)
  ? withTextHelp(part, await readPart('text-help'))
  : withTypes(part.types, part.instructions)
const id = Bun.hash(`${prompt}\n${input}${image ?? ''}`).toString(36)
const file = Bun.file(join(ANSWERS, `${action}-${id}.json`))
if (await file.exists()) {
  console.log(`Saved answer, nothing was sent: ${file.name}`)
} else {
  const key = process.env.DEEPSEEK_API_KEY
  if (!key) fail('Set DEEPSEEK_API_KEY in .env first.')
  // the app does not need the number of tokens, so it is read on the way
  const online = globalThis.fetch
  const withUsage = async (...request: Parameters<typeof fetch>) => {
    const response = await online(...request)
    const body = await response
      .clone()
      .json()
      .catch(() => null)
    console.log('Tokens:', JSON.stringify(body?.usage ?? body))
    return response
  }
  globalThis.fetch = Object.assign(withUsage, online)
  const start = performance.now()
  const answer = await requestJson(key, prompt, input, MAX_TOKENS, {
    image,
    isLong: true,
  })
  mkdirSync(ANSWERS, { recursive: true })
  await Bun.write(file, JSON.stringify(answer, null, 2))
  console.log(
    `Asked the AI, ${Math.round(performance.now() - start)} ms: ${file.name}`,
  )
}
console.log(await file.text())
