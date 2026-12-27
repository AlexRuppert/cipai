import type { SelectionDto } from '@/server/api/flashcards/flashcards.schema'
import { count } from '../statistics/texts'

type Selection = Pick<
  SelectionDto,
  'total' | 'examples' | 'withProgress' | 'withNote'
>

/** Such as "狐狸, 松鼠 and 3 more". */
function nameWords({ examples, total }: Selection): string {
  const more = total - examples.length
  if (more > 0) return `${examples.join(', ')} and ${more} more`
  return examples.join(', ').replace(/, ([^,]+)$/, ' and $1')
}

/** Chosen in another search or filter, so the user may have forgotten them. */
const warnOfHidden = (hidden: number) =>
  hidden
    ? ` ${hidden} of them ${hidden === 1 ? 'is' : 'are'} not shown now.`
    : ''

/** What the user must know before many words are removed from the library. */
export function describeRemoval(selection: Selection, hidden: number) {
  const { total, withProgress, withNote } = selection
  const lost = [
    ...(withProgress ? [`the progress of ${count(withProgress, 'word')}`] : []),
    ...(withNote ? [count(withNote, 'note')] : []),
  ]
  return {
    title: `Remove ${count(total, 'word')}?`,
    description:
      `${nameWords(selection)} ${total === 1 ? 'leaves' : 'leave'} your library.${warnOfHidden(hidden)} ` +
      `${lost.length ? `You lose ${lost.join(' and ')}. ` : ''}This cannot be undone. The dictionary keeps the words.`,
    confirmLabel: `Remove ${count(total, 'word')}`,
  }
}

/** Only words that were reviewed count, because the others stay as they are. */
export function describeReset(selection: Selection, hidden: number) {
  const { total, withProgress } = selection
  const words = count(withProgress, 'word')
  return {
    title: `Reset ${words}?`,
    description:
      `You selected ${nameWords(selection)}.${warnOfHidden(hidden)} ` +
      `${withProgress < total ? `${words} of them ${withProgress === 1 ? 'has' : 'have'} progress. ` : ''}` +
      'You learn them from the start. Their review history is deleted, and this cannot be undone. Tags and notes stay.',
    confirmLabel: `Reset ${words}`,
  }
}
