import { AI_MARK } from '@/lib/flashcard/notes'

export const MAX_AID_LENGTH = 200

/** One line, without the mark that only notes need. */
export const cleanMemoryAid = (text: string) =>
  text.replaceAll(AI_MARK, '').replaceAll(/\s+/g, ' ').trim()
