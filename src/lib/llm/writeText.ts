import { invoke } from './ai'
import {
  maxTokensFor,
  parseWrittenText,
  type WrittenText,
  type writtenTextRequest,
} from './parseWrittenText'
import { systemPrompts } from './systemPrompts'

export async function askText(
  request: ReturnType<typeof writtenTextRequest>,
): Promise<WrittenText> {
  return parseWrittenText(
    await invoke(
      systemPrompts.writeText,
      JSON.stringify(request),
      maxTokensFor(request.length),
    ),
  )
}
