import { invoke } from './ai'
import {
  maxTokensFor,
  parseWrittenText,
  type WrittenText,
  type writtenTextRequest,
} from './parseWrittenText'

export async function askText(
  request: ReturnType<typeof writtenTextRequest>,
): Promise<WrittenText> {
  return parseWrittenText(
    await invoke(
      'writeText',
      JSON.stringify(request),
      maxTokensFor(request.length),
      { isLong: true },
    ),
  )
}
