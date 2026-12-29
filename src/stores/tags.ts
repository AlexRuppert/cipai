import { TagsApi } from '@/lib/api/tags'
import { onOtherUser } from '@/lib/auth/user-change'
import { createLatest } from '@/lib/search/search-state'
import { writableRaw } from '@/lib/svelte.svelte'
import { arrangeTags, mergeTags } from '@/lib/tags/arrange-tags'
import type { TagDto } from '@/server/api/tags/tags.schema'

type Tag = TagDto.Output.Get

/** All tags of the user, in alphabetical order. Null until they are loaded. */
export const allTags = writableRaw<Tag[] | null>(null)

const latest = createLatest()

onOtherUser(() => {
  latest.start()
  allTags.value = null
})

/** Whether it worked. After a failure the tags before stay. */
export async function loadTags(): Promise<boolean> {
  const isCurrent = latest.start()
  const loaded = await TagsApi.load()
  if (loaded && isCurrent()) allTags.value = arrangeTags(loaded)
  return !!loaded
}

/** Shows tags that are new on a card, without loading all again. */
export function showTags(added: Tag[]) {
  if (allTags.value)
    allTags.value = arrangeTags(mergeTags(allTags.value, added))
}

/** Of the ids that were chosen earlier. All of them while the tags are not loaded. */
export const withoutDeleted = (ids: readonly number[]) =>
  ids.filter((id) => allTags.value?.some((tag) => tag.id === id) ?? true)

/** Null if it failed. If there is such a tag already, it is returned as it is. */
export async function createTag(input: TagDto.Input.Post): Promise<Tag | null> {
  const created = await TagsApi.create(input)
  if (created) showTags([created])
  return created
}
