import { cluster } from 'radashi'
import { TAGS_COLORS } from './colors'

/** Words for one request. */
export const WORDS_PER_REQUEST = 40
/** A new tag must be useful for finding words again, and new ones must stay few. */
export const MIN_WORDS_OF_NEW_TAG = 3
export const MAX_NEW_TAGS = 5
const NEW_TAGS_PER_REQUEST = 3
/** Some of them turn out to have too few words. */
const MAX_NEW_TAGS_BEFORE_CHOICE = 2 * MAX_NEW_TAGS

const MAX_MEANINGS = 3
const MAX_MEANING_LENGTH = 80

export interface TaggableWord {
  id: number
  charText: string
  pinyinText: string
  /** Shortened, see `shortMeaning`. */
  meaning: string
  tagIds: number[]
}

export interface TagLook {
  name: string
  color: string
  emoji: string | null
}

/** Without an id it was typed, and is created only when it is used. */
export interface KnownTag extends TagLook {
  id?: number
}

/** What AI said about one tag and some words. */
export interface Found {
  name: string
  /** Only for a new tag. */
  emoji?: string
  wordIds: number[]
}

export interface Proposal extends KnownTag {
  /** Whether AI invented it. */
  isNew: boolean
  words: TaggableWord[]
}

/** Enough to decide on a topic, to save tokens. */
export const shortMeaning = (definitions: string[]) =>
  definitions.slice(0, MAX_MEANINGS).join('; ').slice(0, MAX_MEANING_LENGTH)

/** Equal for names that differ only in case or spaces. */
export const tagKey = (name: string) =>
  name.normalize('NFKC').toLowerCase().replaceAll(/\s+/g, '')

export const includesTag = (tags: { name: string }[], name: string) =>
  tags.some((tag) => tagKey(tag.name) === tagKey(name))

/** The color that the fewest tags have. */
export function nextColor(tags: { color: string }[]): string {
  const uses = (color: string) =>
    tags.filter((tag) => tag.color.toLowerCase() === color).length
  return TAGS_COLORS.reduce((best, color) =>
    uses(color) < uses(best) ? color : best,
  )
}

interface Steps {
  ask: (
    words: TaggableWord[],
    tagNames: string[],
    maxNew: number,
  ) => Promise<Found[]>
  /** Called after each request, so that nothing paid for is lost if the next one fails. */
  onAnswer: (words: TaggableWord[], found: Found[]) => void
  isStopping: () => boolean
  /** Whether the answer is of no use any more, because someone else has signed in. */
  isGone: () => boolean
}

/**
 * Asks about the words, group by group. Each group knows the new tags of those before, so
 * that it does not invent another name for the same.
 */
export async function tagAll(
  words: TaggableWord[],
  knownNames: string[],
  before: Found[],
  canInvent: boolean,
  { ask, onAnswer, isStopping, isGone }: Steps,
): Promise<void> {
  const names = new Map(knownNames.map((name) => [tagKey(name), name]))
  const addNames = (found: Found[]) => {
    for (const { name } of found)
      if (!names.has(tagKey(name))) names.set(tagKey(name), name)
  }
  const knownCount = names.size
  addNames(before)
  for (const group of cluster(words, WORDS_PER_REQUEST)) {
    if (isStopping() || isGone()) return
    const room = MAX_NEW_TAGS_BEFORE_CHOICE - (names.size - knownCount)
    const maxNew = canInvent
      ? Math.max(0, Math.min(room, NEW_TAGS_PER_REQUEST))
      : 0
    const found = await ask(group, [...names.values()], maxNew)
    if (isGone()) return
    addNames(found)
    onAnswer(group, found)
  }
}

/** One proposal for each tag, the largest first, without what the words have already. */
export function summarize(
  found: Found[],
  words: TaggableWord[],
  known: KnownTag[],
): Proposal[] {
  const byId = new Map(words.map((word) => [word.id, word]))
  const byTag = Map.groupBy(found, ({ name }) => tagKey(name))
  const proposals = [...byTag.values()].flatMap((parts) => {
    const { name } = parts[0]!
    const tag =
      known.find((tag) => tag.name === name) ??
      known.find((tag) => tagKey(tag.name) === tagKey(name))
    const ids = new Set(parts.flatMap(({ wordIds }) => wordIds))
    const fitting = [...ids]
      .flatMap((id) => byId.get(id) ?? [])
      .filter(({ tagIds }) => tag?.id === undefined || !tagIds.includes(tag.id))
    if (!fitting.length) return []
    if (tag) return [{ ...tag, isNew: false, words: fitting }]
    if (fitting.length < MIN_WORDS_OF_NEW_TAG) return []
    const emoji = parts.find((part) => part.emoji)?.emoji ?? null
    return [{ name, emoji, color: '', isNew: true, words: fitting }]
  })
  const largestFirst = proposals.toSorted(
    (a, b) => b.words.length - a.words.length,
  )
  const kept = new Set(
    largestFirst.filter(({ isNew }) => isNew).slice(0, MAX_NEW_TAGS),
  )
  const looks: TagLook[] = [...known]
  return largestFirst
    .filter((proposal) => !proposal.isNew || kept.has(proposal))
    .map((proposal) => {
      if (!proposal.isNew) return proposal
      const colored = { ...proposal, color: nextColor(looks) }
      looks.push(colored)
      return colored
    })
}

export const choiceKey = (tag: { name: string }, word?: { id: number }) =>
  word ? `${tagKey(tag.name)} ${word.id}` : tagKey(tag.name)

/** What is left of the proposals without the tags and words that the user turned off. */
export const chosenOf = (
  proposals: Proposal[],
  off: ReadonlySet<string>,
): Proposal[] =>
  proposals
    .filter((tag) => !off.has(choiceKey(tag)))
    .map((tag) => ({
      ...tag,
      words: tag.words.filter((word) => !off.has(choiceKey(tag, word))),
    }))
    .filter(({ words }) => words.length > 0)

export const countWords = (proposals: Proposal[]) =>
  new Set(proposals.flatMap(({ words }) => words.map(({ id }) => id))).size

/**
 * What to save, by the tags as they are now: one that was renamed meanwhile gets its new
 * name, and one that was deleted is left out.
 */
export const toAssignments = (
  chosen: Proposal[],
  current: (TagLook & { id: number })[],
) =>
  chosen.flatMap(({ id, name, color, emoji, words }) => {
    const existing =
      id === undefined
        ? current.find((tag) => tagKey(tag.name) === tagKey(name))
        : current.find((tag) => tag.id === id)
    if (id !== undefined && !existing) return []
    const look = existing ?? { name, color, emoji }
    return [
      {
        name: look.name,
        color: look.color,
        emoji: look.emoji,
        flashcardIds: words.map((word) => word.id),
      },
    ]
  })
