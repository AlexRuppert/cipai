import {
  counted,
  inPractice,
  isExcluded,
  type Progress,
  type Skill,
} from './directions'
import { knowledgeLevel, LEVEL_NAMES, nextDue } from './knowledge'
import { hskOf, nameOfLevel, type Leveled } from '../dictionary/hsk'
import { namesOf, type NamedList } from '../word-lists/word-lists'

/** Every condition that is set must be met. `{}` lets all cards through. */
export interface CardFilter {
  /** At least one of these tags, or every one with `allTags`. */
  tagIds?: number[]
  allTags?: boolean
  untagged?: boolean
  /** In at least one of these word lists or sections. A list includes its sections. */
  listIds?: number[]
  /**
   * Only cards where this skill is turned on and unlocked. The other conditions and the
   * order then look at this skill alone.
   */
  skill?: Skill
  /** Indexes of `LEVEL_NAMES`, any of them. */
  levels?: number[]
  /** HSK levels, any of them. Finds only words of the syllabus. */
  hsk?: number[]
  /** Also other words that are estimated to have one of these levels. */
  hskEstimated?: boolean
  oftenForgotten?: boolean
  /** Marked as hard in a round for walking. */
  hard?: boolean
  ai?: boolean
  /** Which skills are turned off: all, so that the word is excluded, or only some. */
  turnedOff?: TurnedOff
}

export const TURNED_OFF = ['all', 'some'] as const
export type TurnedOff = (typeof TURNED_OFF)[number]

export const TURNED_OFF_LABELS: Record<TurnedOff, string> = {
  all: 'Excluded',
  some: 'Some skills off',
}

export const SORTS = [
  'added',
  'due',
  'known',
  'forgotten',
  'unseen',
  'pinyin',
] as const
export type Sort = (typeof SORTS)[number]

export const SORT_LABELS: Record<Sort, string> = {
  added: 'Newest first',
  due: 'Next review first',
  known: 'Least known first',
  forgotten: 'Most forgotten first',
  unseen: 'Longest not seen first',
  pinyin: 'Pinyin A to Z',
}

/** From this many times on, an answer counts as often forgotten. */
export const OFTEN_FORGOTTEN = 2

/**
 * What extra practice helps with: often forgotten and still not known well, so that a
 * word leaves this group once it is learned.
 */
export const DIFFICULT: CardFilter = { oftenForgotten: true, levels: [1, 2] }

/** What filtering and sorting need to know about a card. */
export interface CardOutline {
  id: number
  createdAt: Date
  pinyin: string
  isAi: boolean
  isHard: boolean
  hsk: number
  rank: number
  tagIds: number[]
  /** With the list of each section. */
  listIds: number[]
  directions: (Progress & {
    lapses: number
    due: Date
    stability: number
    difficulty: number
    lastReview?: Date | null
  })[]
}

type Directions = CardOutline['directions']
type Memory = Pick<Directions[number], 'reps' | 'stability'>

/** Null if nothing was reviewed yet. */
function weakest<T extends Memory>(practiced: T[]): T | null {
  return practiced
    .filter(({ reps }) => reps > 0)
    .reduce<T | null>(
      (min, d) => (min && min.stability <= d.stability ? min : d),
      null,
    )
}

/** For the result of `counted`: a word is as well known as its weakest reviewed answer. */
export function levelOf(practiced: Memory[]): number {
  const answer = weakest(practiced)
  return answer ? knowledgeLevel(answer) : 0
}

/** Null for an excluded word that was never reviewed: it is not waiting to be learned. */
export function levelOfCard<T extends Memory & Progress>(
  directions: T[],
  skill?: Skill,
): number | null {
  const level = levelOf(counted(directions, skill))
  return level === 0 && isExcluded(directions) ? null : level
}

function matchesTurnedOff(directions: Directions, wanted?: TurnedOff) {
  if (!wanted) return true
  if (wanted === 'all') return isExcluded(directions)
  return !isExcluded(directions) && directions.some((d) => !d.isActive)
}

export const timesForgotten = (practiced: Directions) =>
  Math.max(0, ...practiced.map(({ lapses }) => lapses))

export function matchesTags(tagIds: number[], filter: CardFilter): boolean {
  if (filter.untagged && tagIds.length) return false
  if (!filter.tagIds?.length) return true
  const hasTag = (id: number) => tagIds.includes(id)
  return filter.allTags
    ? filter.tagIds.every(hasTag)
    : filter.tagIds.some(hasTag)
}

export const matchesLists = (listIds: number[], filter: CardFilter) =>
  !filter.listIds?.length || filter.listIds.some((id) => listIds.includes(id))

export function matchesHsk(word: Leveled, filter: CardFilter): boolean {
  if (!filter.hsk?.length) return true
  const own = hskOf(word)
  if (!own || (own.isEstimate && !filter.hskEstimated)) return false
  return filter.hsk.includes(own.level)
}

export function matchesFilter(card: CardOutline, filter: CardFilter): boolean {
  if (filter.ai && !card.isAi) return false
  if (filter.hard && !card.isHard) return false
  if (!matchesHsk(card, filter)) return false
  if (!matchesTags(card.tagIds, filter)) return false
  if (!matchesLists(card.listIds, filter)) return false
  if (!matchesTurnedOff(card.directions, filter.turnedOff)) return false
  if (!filter.skill && !filter.levels?.length && !filter.oftenForgotten)
    return true

  const practiced = inPractice(card.directions, filter.skill)
  if (filter.skill && !practiced.length) return false
  if (filter.levels?.length) {
    const level = levelOfCard(card.directions, filter.skill)
    if (level === null || !filter.levels.includes(level)) return false
  }
  return !filter.oftenForgotten || timesForgotten(practiced) >= OFTEN_FORGOTTEN
}

/** The smaller, the earlier in the list. */
function sortKeys(
  card: CardOutline,
  sort: Sort,
  skill?: Skill,
): (number | string)[] {
  const newestFirst = [-card.createdAt.getTime(), -card.id]
  if (sort === 'due') {
    const due = nextDue(card.directions, skill)?.getTime() ?? Infinity
    return [due, card.id]
  }
  if (sort === 'pinyin') {
    // without spaces and tones first, because entries differ in how they are spaced
    const pinyin = card.pinyin.toLowerCase().replaceAll(/\s/g, '')
    return [pinyin.replaceAll(/\d/g, ''), pinyin, ...newestFirst]
  }
  if (sort === 'added') return newestFirst

  const practiced = counted(card.directions, skill)
  if (sort === 'unseen') {
    const seen = Math.max(
      0,
      ...practiced.map(({ lastReview }) => lastReview?.getTime() ?? 0),
    )
    return [seen || Infinity, ...newestFirst]
  }
  if (sort === 'known')
    return [weakest(practiced)?.stability ?? -1, ...newestFirst]
  const difficulty = Math.max(0, ...practiced.map((d) => d.difficulty))
  return [-timesForgotten(practiced), -difficulty, ...newestFirst]
}

export function sortCards(
  cards: CardOutline[],
  sort: Sort,
  skill?: Skill,
): CardOutline[] {
  return cards
    .map((card) => ({ card, keys: sortKeys(card, sort, skill) }))
    .toSorted((a, b) => {
      const index = a.keys.findIndex((key, i) => key !== b.keys[i])
      return index < 0 ? 0 : a.keys[index]! < b.keys[index]! ? -1 : 1
    })
    .map(({ card }) => card)
}

const isOn = (value: CardFilter[keyof CardFilter]) =>
  Array.isArray(value) ? value.length > 0 : !!value

/** The filter without conditions that are off, so that `{}` means none. */
export function changeFilter(
  filter: CardFilter,
  patch: CardFilter,
): CardFilter {
  const next = { ...filter, ...patch }
  if ((next.tagIds?.length ?? 0) < 2) delete next.allTags
  if (!next.hsk?.length) delete next.hskEstimated
  return Object.fromEntries(
    Object.entries(next).filter(([, value]) => isOn(value)),
  )
}

const toggled = (list: number[] = [], item: number) =>
  list.includes(item)
    ? list.filter((other) => other !== item)
    : [...list, item].toSorted((a, b) => a - b)

/** A tag and "Untagged" exclude each other, so choosing one drops the other. */
export const toggleTag = (filter: CardFilter, tagId: number) =>
  changeFilter(filter, {
    tagIds: toggled(filter.tagIds, tagId),
    untagged: false,
  })

export const toggleUntagged = (filter: CardFilter) =>
  changeFilter(filter, { tagIds: [], untagged: !filter.untagged })

/** An excluded word has no skill turned on, so choosing one drops the other. */
export const toggleTurnedOff = (filter: CardFilter, value: TurnedOff) =>
  changeFilter(filter, {
    turnedOff: filter.turnedOff === value ? undefined : value,
    ...(value === 'all' && { skill: undefined }),
  })

export const chooseSkill = (filter: CardFilter, skill?: Skill) =>
  changeFilter(filter, {
    skill,
    ...(skill && filter.turnedOff === 'all' && { turnedOff: undefined }),
  })

export const toggleLevel = (filter: CardFilter, level: number) =>
  changeFilter(filter, { levels: toggled(filter.levels, level) })

export const toggleHsk = (filter: CardFilter, level: number) =>
  changeFilter(filter, { hsk: toggled(filter.hsk, level) })

export const toggleHskEstimates = (filter: CardFilter) =>
  changeFilter(filter, { hskEstimated: !filter.hskEstimated })

export const toggleList = (filter: CardFilter, listId: number) =>
  changeFilter(filter, { listIds: toggled(filter.listIds, listId) })

export const isFiltered = (filter: CardFilter) =>
  Object.values(filter).some(isOn)

/** Drops tags that were deleted, which would otherwise hide every card. */
export function keepKnownTags(
  filter: CardFilter,
  tags: { id: number }[],
): CardFilter {
  const tagIds = filter.tagIds?.filter((id) => tags.some((t) => t.id === id))
  return tagIds?.length === filter.tagIds?.length
    ? filter
    : changeFilter(filter, { tagIds })
}

/** The same for lists. */
export function keepKnownLists(
  filter: CardFilter,
  lists: { id: number }[],
): CardFilter {
  const listIds = filter.listIds?.filter((id) => lists.some((l) => l.id === id))
  return listIds?.length === filter.listIds?.length
    ? filter
    : changeFilter(filter, { listIds })
}

/** The chosen lists as one condition; empty without any. */
export function describeLists(
  filter: CardFilter,
  lists: NamedList[],
): string[] {
  const names = namesOf(lists)
  const chosen = (filter.listIds ?? []).flatMap((id) => names.get(id) ?? [])
  return chosen.length ? [chosen.join(' or ')] : []
}

/** The chosen tags as one condition, such as "food or travel"; empty without any. */
export function describeTags(
  filter: CardFilter,
  tags: { id: number; name: string }[],
): string[] {
  const names = tags
    .filter(({ id }) => filter.tagIds?.includes(id))
    .map(({ name }) => name)
  return names.length ? [names.join(filter.allTags ? ' and ' : ' or ')] : []
}

/** The conditions apart from tags, each with what is left without it. */
export function describeConditions(
  filter: CardFilter,
): { label: string; without: CardFilter }[] {
  const condition = (label: string, off: CardFilter) => ({
    label,
    without: changeFilter(filter, off),
  })
  return [
    ...(filter.skill ? [condition(filter.skill, { skill: undefined })] : []),
    ...(filter.levels ?? []).map((level) => ({
      label: LEVEL_NAMES[level] ?? '',
      without: toggleLevel(filter, level),
    })),
    ...(filter.hsk ?? []).map((level) => ({
      label: `HSK ${nameOfLevel(level)}`,
      without: toggleHsk(filter, level),
    })),
    ...(filter.hskEstimated
      ? [condition('≈ estimated', { hskEstimated: false })]
      : []),
    ...(filter.oftenForgotten
      ? [condition('Often forgotten', { oftenForgotten: false })]
      : []),
    ...(filter.hard ? [condition('Hard on a walk', { hard: false })] : []),
    ...(filter.untagged ? [condition('Untagged', { untagged: false })] : []),
    ...(filter.ai ? [condition('AI', { ai: false })] : []),
    ...(filter.turnedOff
      ? [
          condition(TURNED_OFF_LABELS[filter.turnedOff], {
            turnedOff: undefined,
          }),
        ]
      : []),
  ]
}
