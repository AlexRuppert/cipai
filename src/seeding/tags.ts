import { TagsService } from '@/server/api/tags/tags.service'
import type { TagPostInput } from '@/server/api/tags/tags.schema'
import { TAGS_COLORS } from '@/views/tags'
// Placeholder seed source. Replace this list when you provide the starting tags.
const DEFAULT_COLOR = TAGS_COLORS[0] ?? '#2563eb'
export const seedTags: TagPostInput[] = [
  {
    name: 'food',
    color: TAGS_COLORS[0 % TAGS_COLORS.length] ?? DEFAULT_COLOR,
    emoji: '🍜',
  },
  {
    name: 'colloquial',
    color: TAGS_COLORS[1 % TAGS_COLORS.length] ?? DEFAULT_COLOR,
    emoji: '💬',
  },
  {
    name: 'work&study',
    color: TAGS_COLORS[2 % TAGS_COLORS.length] ?? DEFAULT_COLOR,
    emoji: '📘',
  },
  {
    name: 'travel',
    color: TAGS_COLORS[3 % TAGS_COLORS.length] ?? DEFAULT_COLOR,
    emoji: '✈️',
  },
  {
    name: 'hobbies',
    color: TAGS_COLORS[4 % TAGS_COLORS.length] ?? DEFAULT_COLOR,
    emoji: '🎯',
  },
  {
    name: 'literature',
    color: TAGS_COLORS[5 % TAGS_COLORS.length] ?? DEFAULT_COLOR,
    emoji: '📚',
  },
]

export async function createSeedTags(
  userId: string,
  list: TagPostInput[] = seedTags,
) {
  await TagsService.createMultiple(list, userId)
  return list.length
}
