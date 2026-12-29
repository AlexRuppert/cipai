import { onOtherUser } from '@/lib/auth/user-change'
import { writable } from '@/lib/svelte.svelte'

interface Edit {
  text: string
  title: string
}
interface Drafts extends Edit {
  topic: string
  /** Changes to texts that were opened before, by the text as it was. */
  edits: Record<string, Edit>
}

const empty = (): Drafts => ({ text: '', title: '', topic: '', edits: {} })

/**
 * What was typed for a new text, into a saved one or as the topic of a text by AI, but not used yet. It stays
 * while the user looks at another screen, until the app is closed.
 */
export const readerDrafts = writable<Drafts>(empty())

export const keepDraft = (changes: Partial<Omit<Drafts, 'edits'>>) =>
  Object.assign(readerDrafts.value, changes)

/** Without an edit, the changes to the text are forgotten. */
export function keepEdit(original: string, edit?: Edit) {
  if (edit) readerDrafts.value.edits[original] = edit
  else delete readerDrafts.value.edits[original]
}

onOtherUser(() => (readerDrafts.value = empty()))
