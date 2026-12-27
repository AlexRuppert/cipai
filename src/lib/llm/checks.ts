/** Model output is untrusted; these check its parts. */
export interface AiExample {
  sentence: string
  pinyinToneNumbersText: string
  translation: string
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

export function parseExample(value: unknown): AiExample | undefined {
  if (!isRecord(value)) return undefined
  const { sentence, pinyinToneNumbersText, translation } = value
  if (!isText(sentence) || !isText(pinyinToneNumbersText)) return undefined
  if (!isText(translation)) return undefined
  return { sentence, pinyinToneNumbersText, translation }
}

export const unexpectedFormat = (cause?: unknown) =>
  new Error('The AI returned an answer in an unexpected format.', { cause })
