import { writable } from '@/lib/svelte.svelte'
import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import type { CardDirection, FsrsRating } from '@/server/db/schema'

export interface ReviewItem {
  flashcard: FlashcardDto.Output.Get
  direction: CardDirection
}

export interface ReviewLogEntry {
  flashcardId: number
  direction: CardDirection
  rating: FsrsRating
  reviewedAt: string
}

export interface ReviewSessionMeta {
  logs: ReviewLogEntry[]
}

export interface ReviewSession {
  meta: ReviewSessionMeta
  items: ReviewItem[]
}

export let reviewSession = writable<ReviewSession | null>(null)
