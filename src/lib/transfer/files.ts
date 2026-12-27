import { FlashcardsApi } from '@/lib/api/flashcards'
import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { characterTraining, loadCharacterTraining } from '@/stores/characters'
import { grammarResults, loadGrammarResults } from '@/stores/grammar-results'
import { toneProgress } from '@/stores/tones'
import { toAnkiFile } from './anki'
import { packBackup, toParts, type ReadBackup } from './backup'
import { datedName, textFile } from './save-file'

/** The words that fit, or all of them. Null if they could not be loaded. */
export async function loadAnkiFile(query?: FlashcardDto.Input.ExportQuery) {
  const words = await FlashcardsApi.getExport(query)
  return words && textFile(datedName('words', 'txt'), toAnkiFile(words))
}

/** What the server has, and the training, which only this device has. */
export async function createBackupFile() {
  const backup = await FlashcardsApi.getBackup()
  if (!backup) return null
  const zip = await packBackup(backup, {
    characters: characterTraining.value,
    hearTones: toneProgress.hear.training,
    speakTones: toneProgress.speak.training,
    grammar: grammarResults.value,
  })
  return new File([zip], datedName('backup', 'zip'), { type: zip.type })
}

/**
 * Adds a backup to what is there. The counts are of what was saved before it failed, if it
 * did; then the same can be loaded again to continue.
 */
export async function loadBackup(
  { lists, training }: ReadBackup,
  onProgress: (share: number) => void,
) {
  const result = await FlashcardsApi.loadBackup(toParts(lists), onProgress)
  if (result.isComplete) {
    loadCharacterTraining(training.characters)
    toneProgress.hear.load(training.hearTones)
    toneProgress.speak.load(training.speakTones)
    loadGrammarResults(training.grammar)
  }
  return result
}
