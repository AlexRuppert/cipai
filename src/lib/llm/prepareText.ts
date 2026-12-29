import type { HelpBlock } from '@/lib/reader/text-help'
import { invoke } from './ai'
import { unexpectedFormat } from './checks'
import {
  maxTokensForHelp,
  parseTextHelp,
  type prepareRequest,
} from './parseTextHelp'

/** Sends the sentences and which of their words the user does not know well. */
export async function askTextHelp(
  request: ReturnType<typeof prepareRequest>,
): Promise<HelpBlock> {
  const text = request.sentences.join('\n')
  const response = await invoke(
    'prepareText',
    JSON.stringify(request),
    maxTokensForHelp(text.length),
    { isLong: true },
  )
  const block = parseTextHelp(response, text)
  if (!block.explanations.length) throw unexpectedFormat()
  return block
}
