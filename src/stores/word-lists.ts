import { WordListsApi } from '@/lib/api/word-lists'
import { onOtherUser } from '@/lib/auth/user-change'
import { createLatest } from '@/lib/search/search-state'
import { writableRaw } from '@/lib/svelte.svelte'
import { arrangeLists } from '@/lib/word-lists/word-lists'
import type { WordListDto } from '@/server/api/word-lists/word-lists.schema'

/** Each list followed by its sections. Null until they are loaded. */
export const wordLists = writableRaw<WordListDto.Output.List[] | null>(null)

const latest = createLatest()

onOtherUser(() => {
  latest.start()
  wordLists.value = null
})

/** Whether it worked. After a failure the lists before stay. */
export async function loadWordLists(): Promise<boolean> {
  const isCurrent = latest.start()
  const loaded = await WordListsApi.load()
  if (loaded && isCurrent()) wordLists.value = arrangeLists(loaded)
  return !!loaded
}
