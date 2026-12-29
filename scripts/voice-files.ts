// Keeps the files of the natural voice on this computer, for scripts and tries in the browser.
import { existsSync } from 'node:fs'
import { basename, join } from 'node:path'
import { MODEL_PARTS, SOURCE } from '@/lib/speech/natural/model'
import type { Plugin } from 'vite'

const FOLDER = join('node_modules', '.cache', 'natural')
const PATH = '/natural-files/'

/** `path` is the one in the repository of the model, such as `voices/zf_001.bin`. */
export async function voiceFile(path: string) {
  const file = join(FOLDER, basename(path))
  if (!existsSync(file)) {
    const response = await fetch(SOURCE + path)
    if (!response.ok) throw new Error(`${path}: ${response.status}`)
    await Bun.write(file, response)
  }
  return Bun.file(file)
}

/** Answers for the server of the model, so that a try does not download it each time. */
export async function answerVoice(request: Request) {
  const { pathname } = new URL(request.url)
  if (!pathname.startsWith(PATH)) return undefined
  const file = await voiceFile(pathname.slice(PATH.length))
  const [, from, to] =
    request.headers.get('range')?.match(/^bytes=(\d+)-(\d+)$/) ?? []
  // read as a whole, because Bun would answer 200 to a part of a file
  return from
    ? new Response(
        await file.slice(Number(from), Number(to) + 1).arrayBuffer(),
        { status: 206 },
      )
    : new Response(await file.arrayBuffer())
}

export const localVoiceFiles: Plugin = {
  name: 'local-voice-files',
  configureServer({ middlewares }) {
    middlewares.use(async (request, response, next) => {
      const { range = '' } = request.headers
      const answer = await answerVoice(
        new Request(`http://localhost${request.url}`, { headers: { range } }),
      )
      if (!answer) return next()
      response.statusCode = answer.status
      response.end(await answer.bytes())
    })
  },
}

/** For the page: sends its requests there. */
export const LOCAL_VOICE = `{
  const load = window.fetch
  window.fetch = (url, options) =>
    load(String(url).startsWith('${SOURCE}') ? '${PATH}' + String(url).slice(${SOURCE.length}) : url, options)
}`

export const MODEL_PATH = MODEL_PARTS[0]!.url.slice(SOURCE.length)
