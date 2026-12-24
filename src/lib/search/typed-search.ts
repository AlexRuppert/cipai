import { containsHanzi } from '@/lib/dictionary/dictionary'

/** Long enough that quick typing asks the server only once. */
const PAUSE_MS = 250

/** One Hanzi is a word, but one letter says nothing yet. */
export const isWorthSearching = (text: string) =>
  containsHanzi(text) || text.trim().length >= 2

/** Searches when the user pauses while typing. */
export function createTypedSearch(
  search: (query: string) => void,
  pause = PAUSE_MS,
) {
  let timer: ReturnType<typeof setTimeout> | undefined
  const cancel = () => clearTimeout(timer)

  return {
    type(text: string) {
      cancel()
      if (!isWorthSearching(text)) return
      timer = setTimeout(() => search(text), pause)
    },
    /** Call when a search starts for another reason. */
    cancel,
  }
}
