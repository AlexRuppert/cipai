// The format of a backup. It has its own names and no ids, so that the database can change
// without making old files unreadable. How to change it is in docs/technical-guide.md.
import type {
  CardDirection,
  FsrsRating,
  FsrsState,
  SegmentsType,
} from '@/server/db/schema'
import { getKey } from '../dictionary/dictionary'
import type { OwnSentence } from '../grammar/own-sentences'
import type { GrammarState } from '../grammar/states'
import type { TrainingName } from '../training/trainings'
import type { ExplainedSentence, TextHelp } from '../reader/text-help'
import type { TextOrigin } from '../reader/text-origin'
import { packZip, unpackZip } from './zip'

export const BACKUP_FORMAT = 'cipai-backup'
/** Raise it only if a reader of the old version would misunderstand the new content. */
export const BACKUP_VERSION = 5
/** The model of the schedules. Those of another one are calculated from the answers. */
export const SCHEDULE_MODEL = 'FSRS-7'

export interface BackupEntry {
  charText: string
  pinyinText: string
  definitions: string[]
  example?: { charText: string; pinyinText: string; translation: string }
  measureWord: string | null
  /** Where the entry is from, such as the source dictionary or AI. */
  source: string
}

export interface BackupSchedule {
  model: string
  due: Date
  stability: number
  stabilityFast: number
  difficulty: number
  scheduledDays: number
  learningSteps: number
  reps: number
  lapses: number
  state: FsrsState
  lastReview: Date | null
}

export interface BackupAnswer {
  rating: FsrsRating
  reviewedAt: Date
  elapsedDays: number
  scheduledDays: number
  state: FsrsState
  stateAfter: FsrsState
}

export interface BackupDirection {
  direction: CardDirection
  isActive: boolean
  /** Only saves calculating it: the answers are what counts. */
  schedule: BackupSchedule
  /** The oldest answer first. */
  history: BackupAnswer[]
}

export interface BackupWord extends BackupEntry {
  /** Only for entries that are not from the source dictionary. */
  segments?: (BackupEntry & { pos: SegmentsType })[]
  note: string | null
  noteChangedAt: Date
  addedAt: Date
  /** By name. */
  tags: string[]
  /** The user said that they know it. */
  isKnown: boolean
  directions: BackupDirection[]
}

export interface BackupTag {
  name: string
  color: string
  emoji: string | null
}

export interface BackupText {
  title: string | null
  content: string
  origin: TextOrigin
  isDaily: boolean
  finishedAt: Date | null
  createdAt: Date | null
  updatedAt: Date
  /** What AI said about its words and names. Older files have none. */
  help: TextHelp | null
  explanations: ExplainedSentence[]
}

/** A word list. The pinyin is empty while it is not known which reading is meant. */
export interface BackupList {
  name: string
  words: WordName[]
  sections: { name: string; words: WordName[] }[]
}

/** What the user said about a point of the grammar catalogue. */
export interface BackupGrammar {
  point: string
  state: GrammarState
}

/** A sentence that AI wrote for a grammar point with the words of the user. */
export interface BackupGrammarSentence extends OwnSentence {
  createdAt: Date
}

/** What is known about one item of a training, such as a character or a pair of tones. */
export interface BackupTraining {
  training: TrainingName
  item: string
  /** The latest at the end; for grammar and mix-ups with their day. */
  answers: boolean[] | { day: string; isRight: boolean; asked?: string }[]
  isSoon: boolean
  isLeftOut: boolean
}

type WordName = Pick<BackupEntry, 'charText' | 'pinyinText'>

/** What the server stores. */
export interface ServerBackup {
  tags: BackupTag[]
  words: BackupWord[]
  /** Known words that are not in the library. */
  knownWords: WordName[]
  texts: BackupText[]
  skippedWords: (WordName & { until: Date })[]
  lists: BackupList[]
  grammar: BackupGrammar[]
  /** Missing in backups from before them. */
  grammarSentences: BackupGrammarSentence[]
  training: BackupTraining[]
}

const LISTS = [
  'tags',
  'words',
  'knownWords',
  'texts',
  'skippedWords',
  'lists',
  'grammar',
  'grammarSentences',
  'training',
] as const

/** What was read from a file. The server checks each item when it is loaded. */
export type BackupLists = Record<(typeof LISTS)[number], unknown[]>

export interface ReadBackup {
  createdAt: Date | null
  lists: BackupLists
  /** Whether something that was saved is missing or unreadable. */
  isIncomplete: boolean
}

type Fields = Record<string, unknown>

const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const toFields = (value: unknown): Fields => (isFields(value) ? value : {})
const toList = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : []

/** Indented, so that people can read it, too. */
const toJson = (value: unknown) => JSON.stringify(value, null, 1)

/** Several files, so that damage in one leaves the others readable. */
export function packBackup(
  {
    words,
    tags,
    texts,
    knownWords,
    skippedWords,
    lists,
    grammar,
    grammarSentences,
    training,
  }: ServerBackup,
  now = new Date(),
): Promise<Blob> {
  const all = {
    tags,
    words,
    knownWords,
    texts,
    skippedWords,
    lists,
    grammar,
    grammarSentences,
    training,
  }
  const counts = Object.fromEntries(
    LISTS.map((name) => [name, all[name].length]),
  )
  const files = {
    backup: {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      createdAt: now,
      counts,
    },
    words,
    tags,
    texts,
    lists,
    other: { knownWords, skippedWords, grammar, grammarSentences },
    training,
  }
  return packZip(
    Object.entries(files).map(([name, content]) => ({
      name: `${name}.json`,
      text: toJson(content),
    })),
    now,
  )
}

function parseJson(text: string | null | undefined): unknown {
  try {
    return JSON.parse(text ?? 'null')
  } catch {
    return null
  }
}

/** All files as one value, which is also how versions 1 to 3 were saved. */
async function open(bytes: Uint8Array<ArrayBuffer>): Promise<Fields> {
  const files = await unpackZip(bytes)
  if (!files) return toFields(parseJson(new TextDecoder().decode(bytes)))
  const read = (name: string) => parseJson(files.get(`${name}.json`))
  return {
    ...toFields(read('other')),
    words: read('words'),
    tags: read('tags'),
    texts: read('texts'),
    lists: read('lists'),
    training: read('training'),
    ...toFields(read('backup')),
  }
}

const SCHEDULE_FIELDS_3 = [
  'due',
  'stability',
  'stabilityFast',
  'difficulty',
  'scheduledDays',
  'learningSteps',
  'reps',
  'lapses',
  'state',
  'lastReview',
]

const keyOf = (word: unknown): string | null => {
  const { charText, pinyinText } = toFields(word)
  return typeof charText === 'string' && typeof pinyinText === 'string'
    ? getKey(charText, pinyinText)
    : null
}

/** Schedules became an own part, and "I know it" a part of the word. */
function from3to4({ skippedSuggestions, ...backup }: Fields): Fields {
  const known = new Set(toList(backup.knownWords).map(keyOf))
  known.delete(null)
  const ownKeys = new Set(toList(backup.words).map(keyOf))
  return {
    ...backup,
    skippedWords: skippedSuggestions,
    knownWords: toList(backup.knownWords).filter(
      (word) => !ownKeys.has(keyOf(word)),
    ),
    words: toList(backup.words).map((word) =>
      isFields(word)
        ? {
            ...word,
            isKnown: known.has(keyOf(word)),
            directions: toList(word.directions).map((item) => {
              const direction = toFields(item)
              const schedule = Object.fromEntries(
                SCHEDULE_FIELDS_3.map((name) => [name, direction[name]]),
              )
              return {
                direction: direction.direction,
                isActive: direction.isActive,
                history: direction.history,
                schedule: { model: 'FSRS-7', ...schedule },
              }
            }),
          }
        : word,
    ),
  }
}

/** What the device had is now a list of the account. The group and what was asked lately are left out. */
function from4to5({ training, ...backup }: Fields): Fields {
  const saved = toFields(training)
  const ofDevice = (name: string, field: string) => {
    const { answers, soon, leftOut } = toFields(saved[field])
    const all = toFields(answers)
    return [
      ...new Set([...Object.keys(all), ...toList(soon), ...toList(leftOut)]),
    ].map((item) => ({
      training: name,
      item,
      answers: typeof item === 'string' ? (all[item] ?? []) : [],
      isSoon: toList(soon).includes(item),
      isLeftOut: toList(leftOut).includes(item),
    }))
  }
  const items = [
    ...ofDevice('characters', 'characters'),
    ...ofDevice('hear', 'hearTones'),
    ...ofDevice('speak', 'speakTones'),
    ...Object.entries(toFields(saved.grammar)).map(([item, answers]) => ({
      training: 'grammar',
      item,
      answers,
      isSoon: false,
      isLeftOut: false,
    })),
  ]
  // version 4 was the first with training, and did not count it
  const isDamaged = training !== undefined && !isFields(training)
  return {
    ...backup,
    training: items,
    counts: {
      ...toFields(backup.counts),
      training: isDamaged ? 1 : items.length,
    },
  }
}

/**
 * What turns a backup of each version into the next one. Versions 2 and 3 only added
 * fields to the texts, which have defaults. Never change a step: old files stay as they are.
 */
const UPGRADES: Record<number, (backup: Fields) => Fields> = {
  1: (backup) => backup,
  2: (backup) => backup,
  3: from3to4,
  4: from4to5,
}

/** `newer` if only a newer version of the app understands it. */
export async function readBackup(
  bytes: Uint8Array<ArrayBuffer>,
): Promise<ReadBackup | 'unknown' | 'newer'> {
  let backup = await open(bytes)
  const { format, version } = backup
  if (
    format !== BACKUP_FORMAT ||
    typeof version !== 'number' ||
    !Number.isInteger(version) ||
    version < 1
  )
    return 'unknown'
  if (version > BACKUP_VERSION) return 'newer'
  for (let from = version; from < BACKUP_VERSION; from++)
    backup = UPGRADES[from]!(backup)

  const createdAt = new Date(String(backup.createdAt))
  const counts = toFields(backup.counts)
  const lists = Object.fromEntries(
    LISTS.map((name) => [name, toList(backup[name])]),
  ) as BackupLists
  return {
    createdAt: Number.isNaN(createdAt.getTime()) ? null : createdAt,
    lists,
    isIncomplete: LISTS.some(
      (name) => lists[name].length < Number(counts[name] ?? 0),
    ),
  }
}

/** Half of what the server accepts at once. */
export const MAX_PART_BYTES = 500_000

const encoder = new TextEncoder()
const sizeOf = (value: unknown) =>
  encoder.encode(JSON.stringify(value) ?? '').length

function splitBySize<T>(items: T[], maxBytes: number): T[][] {
  const groups: T[][] = []
  let size = Infinity
  for (const item of items) {
    const bytes = sizeOf(item) + 1
    if (size + bytes > maxBytes) {
      groups.push([])
      size = 0
    }
    groups.at(-1)!.push(item)
    size += bytes
  }
  return groups
}

/** A text with very many explanations becomes several with some of them each. */
function splitText(text: unknown, maxBytes: number): unknown[] {
  if (!isFields(text) || sizeOf(text) <= maxBytes) return [text]
  const groups = splitBySize(toList(text.explanations), maxBytes / 2)
  return groups.map((explanations) => ({ ...text, explanations }))
}

/** The same for a long word list. Its parts have its name, so they become one list again. */
function splitList(list: unknown, maxBytes: number): unknown[] {
  if (!isFields(list) || sizeOf(list) <= maxBytes) return [list]
  const split = (words: unknown) => splitBySize(toList(words), maxBytes / 2)
  return [
    {
      ...list,
      words: [],
      sections: toList(list.sections).map((section) => ({
        ...toFields(section),
        words: [],
      })),
    },
    ...split(list.words).map((words) => ({ ...list, words, sections: [] })),
    ...toList(list.sections).flatMap((section) =>
      split(toFields(section).words).map((words) => ({
        ...list,
        words: [],
        sections: [{ ...toFields(section), words }],
      })),
    ),
  ]
}

/** Pieces that are small enough to send, to be loaded in this order. */
export function toParts(
  lists: BackupLists,
  maxBytes = MAX_PART_BYTES,
): Partial<BackupLists>[] {
  // tags first: words would create those that are missing without their colors
  const split = (list: keyof BackupLists): unknown[] => {
    if (list === 'texts')
      return lists.texts.flatMap((text) => splitText(text, maxBytes))
    if (list === 'lists')
      return lists.lists.flatMap((item) => splitList(item, maxBytes))
    return lists[list]
  }
  const items = LISTS.flatMap((list) =>
    split(list).map((item) => ({ list, item })),
  )
  return splitBySize(items, maxBytes).map((group) => {
    const part: Partial<BackupLists> = {}
    for (const { list, item } of group) (part[list] ??= []).push(item)
    return part
  })
}
