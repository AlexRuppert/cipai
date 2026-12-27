import { TrainingApi } from '@/lib/api/training'
import { onOtherUser } from '@/lib/auth/user-change'
import { createTrainingSync } from '@/lib/training/sync'

/** Only for the stores that hold a training. Others use `training.ts`, which loads them all. */
export const trainingSync = createTrainingSync({
  storage: () => localStorage,
  load: TrainingApi.all,
  save: TrainingApi.save,
})

onOtherUser(trainingSync.reset)
