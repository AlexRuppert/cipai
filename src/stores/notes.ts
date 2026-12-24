import { newerNote, type SavedNote } from '@/lib/flashcard/notes'
import { writable } from '@/lib/svelte.svelte'
import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { flushSync } from 'svelte'

type Card = FlashcardDto.Output.Get

/** Saved or noticed since the app was opened, by id of the card. */
const saved = writable<ReadonlyMap<number, SavedNote>>(new Map())

/** The card whose note is being written; App.svelte shows the form. */
export const cardOfOpenNote = writable<Card | null>(null)

/** Call it directly in a tap: the iPhone opens the keyboard only for a focus during the tap. */
export function editNote(card: Card) {
  cardOfOpenNote.value = card
  flushSync()
}

export function rememberNote(cardId: number, note: SavedNote) {
  saved.value = new Map(saved.value).set(cardId, note)
}

/** Use this instead of `card.note`, so that a change appears at once everywhere. */
export const noteOf = (card: Card) => newerNote(card, saved.value.get(card.id))
