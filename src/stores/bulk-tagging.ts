import { errorText } from '@/lib/error-text'
import { TagsApi } from '@/lib/api/tags'
import { onOtherUser } from '@/lib/auth/user-change'
import { tagWords } from '@/lib/llm/tagWords'
import { writableRaw } from '@/lib/svelte.svelte'
import {
  chosenOf,
  countWords,
  MIN_WORDS_OF_NEW_TAG,
  summarize,
  tagAll,
  toAssignments,
  type Found,
  type KnownTag,
  type TaggableWord,
} from '@/lib/tags/tagging'
import { allTags, loadTags } from './tags'
import { llmApiKey } from './app'
import { rejectedTags, rejectTags } from './tag-suggestions'

interface Run {
  words: TaggableWord[]
  /** Those that AI may use. */
  tags: KnownTag[]
  canInvent: boolean
  /** Words that were not asked about yet. */
  left: TaggableWord[]
  found: Found[]
  /** Tags and words that the user turned off, by `choiceKey`. */
  off: ReadonlySet<string>
  isBusy?: boolean
  isStopping?: boolean
  isSaving?: boolean
  error?: string
}

/** One at a time. It goes on when the dialog is closed, and waits for the user's choice. */
export const bulkTagging = writableRaw<Run | null>(null)

onOtherUser(() => (bulkTagging.value = null))

const update = (news: Partial<Run>) => {
  if (bulkTagging.value) bulkTagging.value = { ...bulkTagging.value, ...news }
}

/** False without a key. Costs the user tokens, so call it only for a tap. */
export function startTagging(
  words: TaggableWord[],
  tags: KnownTag[],
  isOnlyThese: boolean,
): boolean {
  if (!llmApiKey.value) return false
  if (bulkTagging.value) return true
  bulkTagging.value = {
    words,
    tags,
    // with fewer words, no new tag could have enough of them
    canInvent: !isOnlyThese && words.length >= MIN_WORDS_OF_NEW_TAG,
    left: words,
    found: [],
    off: new Set(),
  }
  void continueTagging()
  return true
}

/** Asks about the words that are left. */
export async function continueTagging() {
  const run = bulkTagging.value
  if (!run || run.isBusy || run.isSaving) return
  const { tags, canInvent, left, found } = run
  update({ isBusy: true, isStopping: false, error: undefined })
  // discarded, or someone else has signed in
  const isGone = () => bulkTagging.value?.words !== run.words
  try {
    await tagAll(
      left,
      tags.map(({ name }) => name),
      found,
      canInvent,
      {
        ask: (words, tagNames, maxNew) =>
          tagWords({ words, tagNames, maxNew, avoid: rejectedTags.value }),
        onAnswer: (words, more) => {
          const { left, found } = bulkTagging.value!
          update({
            left: left.slice(words.length),
            found: [...found, ...more],
          })
        },
        isStopping: () => !!bulkTagging.value?.isStopping,
        isGone,
      },
    )
  } catch (error) {
    if (!isGone())
      update({
        error: errorText(error),
      })
  }
  if (!isGone()) update({ isBusy: false, isStopping: false })
}

/** The request that is on its way is paid for, so it is still finished. */
export const stopTagging = () => update({ isStopping: true })

export const proposalsOf = ({ found, words, tags }: Run) =>
  summarize(found, words, tags)

export function toggleChoice(key: string) {
  const off = new Set(bulkTagging.value?.off)
  if (!off.delete(key)) off.add(key)
  update({ off })
}

function finish(run: Run) {
  const proposals = proposalsOf(run)
  const chosen = chosenOf(proposals, run.off)
  rejectTags(
    proposals
      .filter(
        ({ isNew, name }) => isNew && !chosen.some((t) => t.name === name),
      )
      .map(({ name }) => name),
  )
  bulkTagging.value = null
}

/** Saves nothing. New tags that were turned off are not proposed again. */
export function discardTagging() {
  if (bulkTagging.value) finish(bulkTagging.value)
}

/** How many words got tags, or null if it failed; the answers then stay for another try. */
export async function applyTagging(): Promise<number | null> {
  const run = bulkTagging.value
  if (!run || run.isBusy || run.isSaving) return null
  update({ isSaving: true, error: undefined })
  const chosen = chosenOf(proposalsOf(run), run.off)
  const current = (await loadTags()) ? allTags.value : null
  const isGone = () => bulkTagging.value?.words !== run.words
  if (isGone()) return null
  const assignments = current && toAssignments(chosen, current)
  const isSaved =
    !!assignments &&
    (!assignments.length || (await TagsApi.assignToCards(assignments)))
  if (isGone()) return null
  if (!isSaved) {
    update({ isSaving: false, error: 'The tags could not be saved.' })
    return null
  }
  finish(run)
  // some may be new
  loadTags()
  return countWords(chosen)
}
