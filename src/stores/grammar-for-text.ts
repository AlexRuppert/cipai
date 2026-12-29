import { chapters, isWritten } from '@/lib/grammar/catalogue'
import { filterChapters, neededWords } from '@/lib/grammar/grammar'
import { suggestPoint, type StateOfPoints } from '@/lib/grammar/states'
import {
  pointsForText,
  type PointsForText,
} from '@/lib/grammar/suggest-for-text'
import { grammarStates, loadGrammarStates, pointWords } from './grammar'
import { grammarResults } from './grammar-results'

/** The points that a text by AI could practice. Null if they could not be loaded. */
export async function loadPointsForText(): Promise<PointsForText | null> {
  if (!grammarStates.value) await loadGrammarStates()
  const states = grammarStates.value
  if (!states) return null
  const learning = Object.entries(states)
    .filter(([id, state]) => state === 'learning' && isWritten(id))
    .map(([id]) => id)
  try {
    return await pointsForText(learning, grammarResults.value, () =>
      findNext(states),
    )
  } catch {
    // the texts of the grammar points could not be loaded
    return null
  }
}

/** As on the grammar screen. It needs the texts of all points, so they are loaded only now. */
async function findNext(states: StateOfPoints): Promise<string | undefined> {
  const { grammarPoints } = await import('@/lib/grammar/points')
  const needed = new Map(
    [...grammarPoints.values()].map((point) => [point.id, neededWords(point)]),
  )
  const words = pointWords.value
  if (words.state !== 'ready') await words.load([...needed.values()].flat())
  if (words.state !== 'ready') throw new Error('The words could not be loaded.')
  return suggestPoint(
    filterChapters(chapters, ({ id }) => isWritten(id)),
    states,
    (id) => words.hasAll(needed.get(id) ?? []),
  )?.id
}
