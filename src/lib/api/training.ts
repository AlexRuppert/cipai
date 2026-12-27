import type { TrainingItem } from '@/lib/training/items'
import { client } from './client'

/** Says nothing if it fails: the device keeps everything and tries again. */
export class TrainingApi {
  /** Null if it failed. */
  static async all(): Promise<TrainingItem[] | null> {
    const { data, error } = await client.api.training.get()
    return error ? null : data
  }

  static async save(
    items: TrainingItem[],
  ): Promise<'saved' | 'refused' | 'failed'> {
    const { error } = await client.api.training.put({ items })
    if (!error) return 'saved'
    return Number(error.status) === 422 ? 'refused' : 'failed'
  }
}
