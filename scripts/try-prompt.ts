// Sends one real request with a prompt from llm/system-prompts, to judge its answer:
//   bun run ai:try explain-word '{"word":"知道","pinyin":"zhi1dao4","meanings":["to know"],"missing":[]}'
// Costs tokens, so it asks once per start and reuses the answer until the prompt or input changes.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { requestJson } from '@/lib/llm/deepseek'
import { withTypes } from '@/lib/llm/with-types'

const PROMPTS = 'llm/system-prompts'
const ANSWERS = join('node_modules', '.cache', 'ai')
// as much as the longest answer, a round of mixed practice, may take
const MAX_TOKENS = 9000

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

const [action, input, ...rest] = process.argv.slice(2)
if (!action || !input || rest.length)
  fail(`Use: bun run ai:try <name of a prompt in ${PROMPTS}> '<input as JSON>'`)
try {
  JSON.parse(input)
} catch {
  fail(`The input is not JSON: ${input}`)
}
const [types, instructions] = ['ts', 'md'].map((extension) =>
  Bun.file(join(PROMPTS, `${action}.${extension}`)),
)
if (!(await types.exists()) || !(await instructions.exists()))
  fail(`There is no prompt ${action} in ${PROMPTS}.`)

const prompt = withTypes(await types.text(), await instructions.text())
const id = Bun.hash(`${prompt}\n${input}`).toString(36)
const file = Bun.file(join(ANSWERS, `${action}-${id}.json`))
if (await file.exists()) {
  console.log(`Saved answer, nothing was sent: ${file.name}`)
} else {
  const key = process.env.DEEPSEEK_API_KEY
  if (!key) fail('Set DEEPSEEK_API_KEY in .env first.')
  const start = performance.now()
  const answer = await requestJson(key, prompt, input, MAX_TOKENS)
  mkdirSync(ANSWERS, { recursive: true })
  await Bun.write(file, JSON.stringify(answer, null, 2))
  console.log(
    `Asked the AI, ${Math.round(performance.now() - start)} ms: ${file.name}`,
  )
}
console.log(await file.text())
