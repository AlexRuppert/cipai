// What the test page /voices.html and the natural voice need from the development server.
import type { Plugin } from 'vite'
import { appendFile, mkdir } from 'node:fs/promises'

/** What the phone reports; see src/lib/speech/natural/report.ts. */
const LOG_FOLDER = 'node_modules/.cache/voices'
const LONGEST_REPORT = 20_000

export const voiceLog: Plugin = {
  name: 'voice-log',
  apply: 'serve',
  configureServer({ middlewares }) {
    middlewares.use('/dev/log', async (request, response) => {
      let text = ''
      for await (const chunk of request)
        if (text.length < LONGEST_REPORT) text += String(chunk)
      await mkdir(LOG_FOLDER, { recursive: true })
      await appendFile(
        `${LOG_FOLDER}/log.txt`,
        `${new Date().toISOString()} ${text.replaceAll('\n', '\\n')}\n`,
      )
      response.statusCode = 204
      response.end()
    })
  },
}
