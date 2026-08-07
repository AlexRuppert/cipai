import { getFileSink, getStreamFileSink } from '@logtape/file'
import {
  configure,
  getJsonLinesFormatter,
  getLogger,
  getTextFormatter,
} from '@logtape/logtape'

export async function configureLogging(): Promise<void> {
  await configure({
    sinks: {
      file: getStreamFileSink('logs/app.jsonl', {
        formatter: getTextFormatter({
          value(value, inspect) {
            // Custom formatting for numbers
            if (typeof value === 'object') {
              return JSON.stringify(value, null, 2)
            }
            // Fall back to default for everything else
            return inspect(value)
          },
        }),
      }),
    },
    loggers: [
      {
        category: ['app'],
        lowestLevel: 'info',
        sinks: ['file'],
      },
      { category: ['logtape', 'meta'], sinks: [] },
    ],
  })
}

export const logger = getLogger(['app'])
