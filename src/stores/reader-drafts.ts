import { onOtherUser } from '@/lib/auth/user-change'
import { writable } from '@/lib/svelte.svelte'

const EMPTY = { text: '', title: '', topic: '' }

/**
 * What was typed for a new text or as the topic of a text by AI, but not used yet. It stays
 * while the user looks at another screen, until the app is closed.
 */
export const readerDrafts = writable({ ...EMPTY })

export const keepDraft = (changes: Partial<typeof EMPTY>) =>
  Object.assign(readerDrafts.value, changes)

onOtherUser(() => (readerDrafts.value = { ...EMPTY }))
