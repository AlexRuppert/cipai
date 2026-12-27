import { drawAll, shuffle } from '../training/certainty'
import type { SavedSentence } from './own-sentences'
import {
  groupWords,
  joinWords,
  practicedIn,
  readWords,
  type GrammarPoint,
  type MarkedWord,
  type WordGroup,
} from './grammar'

/** A sentence without one fixed word of its pattern. The wrong words fit in no reading of it. */
export interface Gap {
  zh: string
  word: string
  /** With pinyin: "被|bei4". */
  wrong: string[]
}
export type Gaps = Readonly<Record<string, Gap[]>>

/** What the app has written for the questions, next to the texts of the points. */
export interface PracticeData {
  gaps: Gaps
  /** Parts that belong in no sentence of a point, for those without a fitting gap. */
  add: Readonly<Record<string, string[]>>
  /** Wrong words of the gaps that would be right in another order. */
  onlyInGaps: Readonly<Record<string, string[]>>
}

/** What all questions share: the right sentence, with pinyin and parts, and its meaning. */
interface Sentence {
  id: string
  marked: string
  en: string
  /** Of a sentence that AI wrote with the words of the user. */
  ownId?: number
}

export type OrderQuestion = Sentence & {
  kind: 'order'
  /** The whole sentence. Those that are not moved stay where they are, as does punctuation. */
  groups: (WordGroup & { isMoved: boolean })[]
  /** The groups to move, mixed, and some that do not belong in the sentence. */
  tiles: WordGroup[]
}
export type GapQuestion = Sentence & {
  kind: 'gap'
  groups: WordGroup[]
  /** Which group is missing. */
  gap: number
  options: MarkedWord[]
  right: string
}
export type PickQuestion = Sentence & {
  kind: 'pick'
  /** Sentences with pinyin. */
  options: string[]
  why: string
}
export type GrammarQuestion = OrderQuestion | GapQuestion | PickQuestion

const textOf = (group: WordGroup) => joinWords(group.words)

/** Parts too many, so that the last ones do not follow from the others. */
const EXTRA_TILES = 2

/** Fewer say nothing about the order. */
const MIN_TILES = 3

/** Points where two parts can be exchanged, as "A or B" and "B or A" say the same. */
const EXCHANGEABLE = new Set([
  'or',
  'haishi-or',
  'either-or',
  'neither-nor',
  'both-and',
  'as-well-as',
  'while',
  'sometimes',
  'two-sides',
])

/** Other right orders of the tiles, by their place in the sentence of the app. */
const OTHER_ORDERS: Record<string, number[][]> = {
  // 我今天去, 今天我去
  'time-position': [[1, 0, 2]],
  // 你难道忘了吗, 难道你忘了吗
  nandao: [[1, 0, 2, 3]],
  // 我家离学校很远, 学校离我家很远
  li: [
    [2, 1, 0, 3],
    [2, 1, 0, 3, 4],
  ],
  'same-as': [
    [2, 1, 0, 3],
    [2, 1, 0, 3, 4],
  ],
  // 他跑得比我快, 他比我跑得快
  'bi-verb': [[0, 3, 4, 1, 2, 5]],
}

/** Whether the tiles are in a right order; tiles with the same words are the same. */
export function isRightOrder(
  { id, groups }: Pick<OrderQuestion, 'id' | 'groups'>,
  placed: WordGroup[],
): boolean {
  const right = groups.filter(({ isMoved }) => isMoved)
  if (placed.length !== right.length) return false
  const isSame = (order: WordGroup[]) =>
    order.every((group, index) => textOf(group) === textOf(placed[index]!))
  if (isSame(right)) return true
  if (EXCHANGEABLE.has(id)) {
    const slots = (order: WordGroup[]) =>
      order
        .filter(({ kind }) => kind === 'slot')
        .map(textOf)
        .sort()
        .join()
    return (
      slots(right) === slots(placed) &&
      right.every(
        (group, index) =>
          placed[index]!.kind === group.kind &&
          (group.kind === 'slot' || textOf(group) === textOf(placed[index]!)),
      )
    )
  }
  if (id === 'topic-first') {
    // 我这本书看过 for 这本书我看过
    const start = right.findIndex(
      ({ words }) => words[0]?.part === 'whole sentence',
    )
    const subjectFirst = [right[start]!, ...right.toSpliced(start, 1)]
    return start > 0 && isSame(subjectFirst)
  }
  return (OTHER_ORDERS[id] ?? []).some(
    (order) =>
      order.length === right.length &&
      isSame(order.map((index) => right[index]!)),
  )
}

/** Parts that are wrong wherever they are put in this sentence. */
function extraTiles(
  id: string,
  right: WordGroup[],
  { gaps, add, onlyInGaps }: PracticeData,
  /** Written for this very sentence. */
  own: string[],
  random: () => number,
): WordGroup[] {
  const fixed = right.filter(({ kind }) => kind === 'fixed').map(textOf)
  const fromGaps = (gaps[id] ?? [])
    .filter(({ word }) => fixed.includes(word))
    .flatMap(({ wrong }) => wrong)
  const candidates = [own, fromGaps, add[id] ?? []].flatMap((marked) =>
    shuffle([...new Set(marked)], random).flatMap(readWords),
  )
  const used = new Set([...right.map(textOf), ...(onlyInGaps[id] ?? [])])
  return candidates
    .filter(({ text }) => !used.has(text) && used.add(text))
    .slice(0, EXTRA_TILES)
    .map((word) => ({ words: [word], after: '', kind: 'fixed' }))
}

/** Mixes the parts of the pattern. The other words stay, as they could stand in several places. */
function orderQuestion(
  sentence: Sentence,
  data: PracticeData,
  wrong: string[],
  random: () => number,
): OrderQuestion | undefined {
  const words = readWords(sentence.marked)
  let groups = groupWords(words)
  // a pattern without fixed words has too few parts: then the single words are moved
  if (!groups.some(({ kind }) => kind === 'fixed') && groups.length > 1) {
    const parts = groups.filter(({ kind }) => kind).length
    if (parts < MIN_TILES)
      groups = words.reduce<WordGroup[]>((single, word) => {
        const last = single.at(-1)
        if (!word.pinyin && last) last.after += word.text
        else
          single.push({
            words: [word],
            after: '',
            ...(word.part && { kind: 'slot' as const }),
          })
        return single
      }, [])
  }
  const parts = groups.map((group) => ({ ...group, isMoved: !!group.kind }))
  const right = parts.filter(({ isMoved }) => isMoved)
  if (new Set(right.map(textOf)).size < MIN_TILES) return undefined
  const question = { ...sentence, kind: 'order' as const, groups: parts }
  const extra = extraTiles(sentence.id, right, data, wrong, random)
  if (extra.length < EXTRA_TILES) return undefined
  let tiles = shuffle([...right, ...extra], random)
  // mixed by chance into a right order; the next one is wrong unless the parts repeat
  for (let turn = 0; turn < tiles.length; turn++) {
    if (
      !isRightOrder(
        question,
        tiles.filter((tile) => !extra.includes(tile)),
      )
    )
      break
    tiles = [...tiles.slice(1), tiles[0]!]
  }
  return { ...question, tiles }
}

function gapQuestion(
  sentence: Sentence,
  { word, wrong }: Omit<Gap, 'zh'>,
  random: () => number,
): GapQuestion | undefined {
  const groups = groupWords(readWords(sentence.marked))
  const gap = groups.findIndex(
    (group) => group.kind === 'fixed' && textOf(group) === word,
  )
  const missing = groups[gap]
  if (!missing) return undefined
  const right: MarkedWord = {
    text: word,
    pinyin: missing.words.map(({ pinyin }) => pinyin).join(''),
  }
  return {
    ...sentence,
    kind: 'gap',
    groups,
    gap,
    options: shuffle([right, ...wrong.flatMap(readWords)], random),
    right: word,
  }
}

/** Sentences that AI wrote for the user, of any point. The fresh ones are asked first. */
export interface OwnSentences {
  own?: readonly SavedSentence[]
  fresh?: ReadonlySet<number>
}

/** Everything that can be asked about a point, by kind and each kind mixed. */
export function questionsAbout(
  point: GrammarPoint,
  data: PracticeData,
  { own = [] }: Pick<OwnSentences, 'own'> = {},
  random: () => number = Math.random,
): Record<GrammarQuestion['kind'], GrammarQuestion[]> {
  const { id, marked, mistakes } = point
  const sentences = practicedIn(point).flatMap(({ zh, en }): Sentence[] =>
    marked[zh] ? [{ id, en, marked: marked[zh] }] : [],
  )
  const written = own
    .filter(({ point: of }) => of === id)
    .map((item) => ({
      sentence: { id, en: item.en, marked: item.marked, ownId: item.id },
      gap: item.gap,
    }))
  const gaps = [
    ...(data.gaps[id] ?? []).map((gap) => ({
      sentence: sentences.find((s) => s.marked === marked[gap.zh]),
      gap,
    })),
    ...written,
  ]
  const orders = [
    ...sentences.map((sentence) => ({ sentence, gap: undefined })),
    ...written,
  ]
  return {
    gap: shuffle(gaps, random).flatMap(
      ({ sentence, gap }) =>
        (sentence && gap && gapQuestion(sentence, gap, random)) ?? [],
    ),
    order: shuffle(orders, random).flatMap(
      ({ sentence, gap }) =>
        orderQuestion(sentence, data, gap?.wrong ?? [], random) ?? [],
    ),
    pick: shuffle(mistakes, random).flatMap(({ wrong, right, en, why }) => {
      const [bad, good] = [marked[wrong], marked[right]]
      if (!bad || !good) return []
      const options = shuffle([good, bad], random)
      return [{ id, en, why, marked: good, kind: 'pick' as const, options }]
    }),
  }
}

export const POINTS_IN_ROUND = 5
const ROUND_LENGTH = 10
const MAX_PER_POINT = 4

/** How many questions a round has about each of so many points. */
export const questionsPerPoint = (points: number) =>
  Math.min(
    MAX_PER_POINT,
    Math.floor(ROUND_LENGTH / Math.max(1, Math.min(points, POINTS_IN_ROUND))),
  )

/** Fresh sentences first; otherwise the kinds take turns, and no sentence comes twice. */
function chooseQuestions(
  about: Record<GrammarQuestion['kind'], GrammarQuestion[]>,
  count: number,
  fresh: ReadonlySet<number>,
  random: () => number,
): GrammarQuestion[] {
  const isFresh = ({ ownId }: GrammarQuestion) =>
    ownId !== undefined && fresh.has(ownId)
  const freshFirst = (questions: GrammarQuestion[]) =>
    questions.toSorted((a, b) => Number(isFresh(b)) - Number(isFresh(a)))
  const kinds = [...drawAll(Object.values(about), random)].map(freshFirst)
  // a kind with few questions takes its sentences first, or another one could use them all
  const byAmount = kinds.toSorted((a, b) => a.length - b.length)
  const used = new Set<string>()
  const all: GrammarQuestion[] = []
  for (;;) {
    const turn = new Map<GrammarQuestion[], GrammarQuestion>()
    for (const questions of byAmount) {
      const next = questions.find(({ marked }) => !used.has(marked))
      if (!next) continue
      used.add(next.marked)
      turn.set(questions, next)
    }
    if (!turn.size) return freshFirst(all).slice(0, count)
    all.push(...kinds.flatMap((questions) => turn.get(questions) ?? []))
  }
}

/** Up to ten questions about up to five points. Those about one point do not follow each other. */
export function makeRound(
  points: GrammarPoint[],
  data: PracticeData,
  { own = [], fresh = new Set() }: OwnSentences = {},
  random: () => number = Math.random,
): GrammarQuestion[] {
  const asked = points.slice(0, POINTS_IN_ROUND)
  const count = questionsPerPoint(asked.length)
  const byPoint = asked.map((point) =>
    chooseQuestions(
      questionsAbout(point, data, { own }, random),
      count,
      fresh,
      random,
    ),
  )
  return Array.from({ length: count }, (_, turn) =>
    byPoint.flatMap((questions) => questions[turn] ?? []),
  ).flat()
}
