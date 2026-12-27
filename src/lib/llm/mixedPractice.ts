import type { PlannedQuestion } from '@/lib/mixed-practice/plan'
import type { MixedPracticeDto } from '@/server/api/flashcards/flashcards.schema'
import { invoke } from './ai'
import {
  MAX_TOKENS,
  mixedPracticeRequest,
  parseMixedPractice,
} from './parseMixedPractice'
import { systemPrompts } from './systemPrompts'

export async function askMixedPractice(
  theme: string,
  planned: PlannedQuestion[],
  material: MixedPracticeDto,
) {
  const response = await invoke(
    systemPrompts.mixedPractice,
    JSON.stringify(mixedPracticeRequest(theme, planned, material)),
    MAX_TOKENS,
  )
  return parseMixedPractice(response, planned)
}
