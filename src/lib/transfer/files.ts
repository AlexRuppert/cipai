import { toaster } from '@/components/Toaster.svelte'
import { FlashcardsApi } from '@/lib/api/flashcards'
import { syncTraining } from '@/stores/training'
import { packBackup, toParts, type ReadBackup } from './backup'
import { datedName } from './save-file'

export async function createBackupFile() {
  // the last answers may not be in the account yet
  if (!(await syncTraining())) {
    toaster.error({
      title: 'No backup',
      description: 'Your training could not be saved in your account first.',
    })
    return null
  }
  const backup = await FlashcardsApi.getBackup()
  if (!backup) return null
  const zip = await packBackup(backup)
  return new File([zip], datedName('backup', 'zip'), { type: zip.type })
}

/**
 * Adds a backup to what is there. The counts are of what was saved before it failed, if it
 * did; then the same can be loaded again to continue.
 */
export async function loadBackup(
  { lists }: ReadBackup,
  onProgress: (share: number) => void,
) {
  // what this device knows counts more
  await syncTraining()
  const result = await FlashcardsApi.loadBackup(toParts(lists), onProgress)
  await syncTraining()
  return result
}
