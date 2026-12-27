import extraParts from '@/assets/data/grammar/extra-parts.json'
import gaps from '@/assets/data/grammar/gaps.json'
import type { PracticeData } from './practice'

/** Only screens that load later may import this. */
export const practiceData: PracticeData = { gaps, ...extraParts }
