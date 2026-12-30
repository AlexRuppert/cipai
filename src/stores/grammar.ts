import { GrammarApi } from '@/lib/api/grammar'
import { onOtherUser } from '@/lib/auth/user-change'
import { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
import {
  withChanges,
  type GrammarState,
  type StateChange,
  type StateOfPoints,
} from '@/lib/grammar/states'
import { createLatest } from '@/lib/search/search-state'
import { writable, writableRaw } from '@/lib/svelte.svelte'
import { forgetResults } from './grammar-results'
import type { GrammarDto } from '@/server/api/grammar/grammar.schema'
import { push } from 'svelte-spa-router'

/** The id of the point shown over the screen; App.svelte shows it. */
export const openGrammarPoint = writable<string | null>(null)

/** The id of the point that a new text by AI should use; the reader takes it from here. */
export const pointForText = writable<string | null>(null)

/** Goes to the reader, which owns all texts. Nothing is asked before the user taps "Write" there. */
export function startTextWith(id: string) {
  openGrammarPoint.value = null
  pointForText.value = id
  push('/reader')
}

const START = {
  tab: 'points' as 'points' | 'words',
  query: '',
  /** HSK; null shows all. */
  level: null as number | null,
  /** Null shows all. */
  state: null as GrammarState | 'new' | null,
  scrollTop: 0,
  /** The first point on the screen and how far it is from the edge: heights above it are estimated. */
  firstPoint: null as { id: string; top: number } | null,
}

/** What the list of grammar points shows, for coming back from one of them. */
export const grammarList = writable<typeof START>({ ...START })

/** Null until they are loaded. */
export const grammarStates = writableRaw<StateOfPoints | null>(null)

/** The words that all points need, so that returning to the list does not wait for them. */
export const pointWords = writableRaw(new GrammarWords())

const latest = createLatest()
/** One request after the other, so that quick taps are saved in their order. */
let queue: Promise<unknown> = Promise.resolve()

onOtherUser(() => {
  latest.start()
  grammarStates.value = null
  pointWords.value = new GrammarWords()
  pointForText.value = null
  grammarList.value = { ...START }
})

/** Shows the answer, unless something was changed since. */
async function send(request: () => Promise<GrammarDto.PointState[] | null>) {
  const isCurrent = latest.start()
  const answer = queue.then(request)
  queue = answer
  const states = await answer
  if (states && isCurrent())
    grammarStates.value = Object.fromEntries(
      states.map(({ id, state }) => [id, state]),
    )
  return { isSaved: !!states, isCurrent: isCurrent() }
}

/** Returns whether it worked. */
export const loadGrammarStates = async () =>
  (await send(() => GrammarApi.states())).isSaved

/** Shows the change at once. After a failure, what is saved comes back. */
export async function changeGrammarStates(
  changes: StateChange[],
): Promise<boolean> {
  const before = grammarStates.value
  if (!before || !changes.length) return false
  grammarStates.value = withChanges(before, changes)
  // learning it again starts anew
  forgetResults(
    changes.flatMap(({ id, state }) => (state === 'learning' ? [id] : [])),
  )
  const { isSaved, isCurrent } = await send(() => GrammarApi.change(changes))
  if (!isSaved && isCurrent) {
    grammarStates.value = before
    loadGrammarStates()
  }
  return isSaved
}
