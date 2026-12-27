import type { PlannedQuestion } from '@/lib/mixed-practice/plan'
import type { Difficulty } from '@/lib/mixed-practice/wishes'
import type { MixedPracticeDto } from '@/server/api/flashcards/flashcards.schema'
import { invoke } from './ai'
import {
  MAX_TOKENS,
  mixedPracticeRequest,
  parseMixedPractice,
} from './parseMixedPractice'

export async function askMixedPractice(
  theme: string,
  difficulty: Difficulty,
  planned: PlannedQuestion[],
  material: MixedPracticeDto,
) {
  const response = await invoke(
    'mixedPractice',
    JSON.stringify(mixedPracticeRequest(theme, difficulty, planned, material)),
    MAX_TOKENS,
  )
  return parseMixedPractice(response, planned, difficulty)
}
