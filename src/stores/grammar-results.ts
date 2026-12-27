import { onOtherUser } from '@/lib/auth/user-change'
import {
  addResult,
  parseResults,
  replaceResult,
  withoutResults,
  type GrammarResults,
} from '@/lib/grammar/results'
import { itemsOfGrammar, toGrammarResults } from '@/lib/training/items'
import { writableRaw } from '@/lib/svelte.svelte'
import { format } from 'date-fns'
import { trainingSync } from './training-sync'

const STORAGE_KEY = 'cipai.grammar.v1'

/** Of practicing. They are also in the account. */
export const grammarResults = writableRaw<GrammarResults>(read())

trainingSync.register({
  trainings: ['grammar'],
  items: () => itemsOfGrammar(grammarResults.value),
  show: (items) => store(toGrammarResults(items)),
})

onOtherUser(() => store({}))

export const saveGrammarResult = (id: string, isRight: boolean) =>
  save(
    addResult(grammarResults.value, id, {
      day: format(new Date(), 'yyyy-MM-dd'),
      isRight,
    }),
  )

/** For a point of which a question was taken out of the round; `before` is what was saved then. */
export const correctGrammarResult = (
  id: string,
  before: GrammarResults,
  isRight: boolean | null,
) =>
  save(
    replaceResult(grammarResults.value, id, before[id], {
      day: format(new Date(), 'yyyy-MM-dd'),
      isRight,
    }),
  )

export function forgetResults(ids: string[]) {
  if (ids.some((id) => grammarResults.value[id]))
    save(withoutResults(grammarResults.value, ids))
}

function read(): GrammarResults {
  try {
    return parseResults(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'))
  } catch {
    return {}
  }
}

function save(results: GrammarResults) {
  const before = itemsOfGrammar(grammarResults.value)
  store(results)
  trainingSync.changed(before, itemsOfGrammar(results))
}

function store(results: GrammarResults) {
  grammarResults.value = results
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(results))
  } catch (error) {
    console.warn('The result could not be saved', error)
  }
}
