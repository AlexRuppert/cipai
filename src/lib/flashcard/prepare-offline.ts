import { FlashcardsApi } from '@/lib/api/flashcards'
import { offlineCards } from '@/stores/offline-cards'
import { buildSession, MAX_INTRODUCED, newWordsIn } from './review'

/**
 * Keeps what is due next on this device, so that a session can start without a connection.
 * Does nothing if that was done lately.
 */
export async function prepareOffline(): Promise<void> {
  if (offlineCards.isFresh()) return
  const due = await FlashcardsApi.getDueForLater()
  if (!due) return
  const { items, now, lastAnswer } = due
  const words = newWordsIn(buildSession(items, now).items)
  const introductions = words.length
    ? await FlashcardsApi.getIntroductions({
        ids: words.slice(0, MAX_INTRODUCED),
        isPractice: false,
      })
    : []
  offlineCards.keep({ items, introductions, now, lastAnswer })
}
