import BookOpenText from '@lucide/svelte/icons/book-open-text'
import Ear from '@lucide/svelte/icons/ear'
import Mic from '@lucide/svelte/icons/mic'

export const SKILL_ICONS = { Read: BookOpenText, Speak: Mic, Listen: Ear }

/** The same for CardIcon. */
export const CARD_SKILL_ICONS = {
  Read: 'book-open-text',
  Speak: 'mic',
  Listen: 'ear',
} as const
