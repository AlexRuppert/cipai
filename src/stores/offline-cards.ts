import { onOtherUser } from '@/lib/auth/user-change'
import { createOfflineCards } from '@/lib/flashcard/offline-cards'

/** Kept in localStorage, because a session has to start without a connection. */
export const offlineCards = createOfflineCards(() => localStorage)

onOtherUser(offlineCards.clear)
