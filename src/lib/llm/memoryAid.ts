import { invoke } from './ai'
import { parseMemoryAid, type characterAidRequest, type memoryAidRequest } from './parseMemoryAid'
import { systemPrompts } from './systemPrompts'

const MAX_TOKENS = 150

export async function askMemoryAid(
  request: ReturnType<typeof memoryAidRequest>,
): Promise<string> {
  return parseMemoryAid(
    await invoke(systemPrompts.memoryAid, JSON.stringify(request), MAX_TOKENS),
  )
}

export async function askCharacterAid(
  request: ReturnType<typeof characterAidRequest>,
): Promise<string> {
  return parseMemoryAid(
    await invoke(
      systemPrompts.characterAid,
      JSON.stringify(request),
      MAX_TOKENS,
    ),
  )
}
