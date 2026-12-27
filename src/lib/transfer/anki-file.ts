import { FlashcardsApi } from '@/lib/api/flashcards'
import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { toAnkiFile } from './anki'
import { datedName, textFile } from './save-file'

/**
 * The words that fit, or all of them. Null if they could not be loaded. Apart from
 * `files.ts`, because the library is loaded at the start and needs no backups.
 */
export async function loadAnkiFile(query?: FlashcardDto.Input.ExportQuery) {
  const words = await FlashcardsApi.getExport(query)
  return words && textFile(datedName('words', 'txt'), toAnkiFile(words))
}
