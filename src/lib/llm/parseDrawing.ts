import { isRecord, unexpectedFormat } from './checks'

const MAX_CHARACTERS = 10

/** The Hanzi a drawing may show, best first. Empty if there is none. */
export function parseDrawing(response: unknown): string[] {
  if (!isRecord(response) || typeof response.c !== 'string')
    throw unexpectedFormat()
  const characters = response.c.match(/\p{Script=Han}/gu) ?? []
  return [...new Set(characters)].slice(0, MAX_CHARACTERS)
}
