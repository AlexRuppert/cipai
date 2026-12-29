import { invoke } from './ai'
import { parseDrawing } from './parseDrawing'

// ten Hanzi need about 20
const MAX_TOKENS = 60

export async function readDrawing(image: string): Promise<string[]> {
  return parseDrawing(await invoke('readDrawing', '', MAX_TOKENS, { image }))
}
