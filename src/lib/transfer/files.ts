import { FlashcardsApi } from '@/lib/api/flashcards'
import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { toAnkiFile } from './anki'
import { datedName, textFile } from './save-file'

/** The words that fit, or all of them. Null if they could not be loaded. */
export async function loadAnkiFile(query?: FlashcardDto.Input.ExportQuery) {
  const words = await FlashcardsApi.getExport(query)
  return words && textFile(datedName('words', 'txt'), toAnkiFile(words))
}

export async function loadBackup() {
  const backup = await FlashcardsApi.getBackup()
  return (
    backup &&
    textFile(datedName('backup', 'json'), JSON.stringify(backup, null, 1))
  )
}
