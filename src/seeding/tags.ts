import type { TagPostInput } from '@/server/api/tags/tags.schema'
import { TAGS_COLORS } from '@/views/tags'

/** Tags of the test library; some have no words on purpose. */
const TAGS: [name: string, emoji: string | null][] = [
  ['food', '🍜'],
  ['colloquial', '💬'],
  ['work&study', '📘'],
  ['travel', '✈️'],
  ['hobbies', '🎯'],
  ['literature', '📚'],
  ['people', '👪'],
  ['time', '⏰'],
  ['places', '📍'],
  ['verbs', '🏃'],
  ['descriptions', '🎨'],
  ['difficult', '🔥'],
  ['HSK 1', null],
  ['HSK 2', null],
  ['words for the next trip', '🧳'],
]

export const seedTags: TagPostInput[] = TAGS.map(([name, emoji], index) => ({
  name,
  emoji,
  color: TAGS_COLORS[index % TAGS_COLORS.length],
}))
