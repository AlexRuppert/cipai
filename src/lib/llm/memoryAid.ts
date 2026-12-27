import { invoke } from './ai'
import { parseMemoryAid, type characterAidRequest, type memoryAidRequest } from './parseMemoryAid'

const MAX_TOKENS = 150

export async function askMemoryAid(
  request: ReturnType<typeof memoryAidRequest>,
): Promise<string> {
  return parseMemoryAid(
    await invoke('memoryAid', JSON.stringify(request), MAX_TOKENS),
  )
}

export async function askCharacterAid(
  request: ReturnType<typeof characterAidRequest>,
): Promise<string> {
  return parseMemoryAid(
    await invoke(
      'characterAid',
      JSON.stringify(request),
      MAX_TOKENS,
    ),
  )
}
