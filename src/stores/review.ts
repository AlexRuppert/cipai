import { writable } from '@/lib/svelte.svelte'
import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import type { CardDirection } from '@/server/db/schema'

export interface ReviewItem {
  flashcard: FlashcardDto.Output.Get
  direction: CardDirection
}

export interface ReviewSessionMeta {
  // TODO: session metadata (e.g. started at, source)
}

export interface ReviewSession {
  meta: ReviewSessionMeta
  items: ReviewItem[]
}

export let reviewSession = writable<ReviewSession | null>(null)
