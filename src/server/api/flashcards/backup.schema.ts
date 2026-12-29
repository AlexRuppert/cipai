import { MAX_NOTE_LENGTH } from '@/lib/flashcard/notes'
import { MAX_TEXT_LENGTH } from '@/lib/reader/reading'
import { MAX_TITLE_LENGTH } from '@/lib/reader/saved-text'
import { TextOrigins } from '@/lib/reader/text-origin'
import {
  SCHEDULE_MODEL,
  type BackupAnswer,
  type BackupDirection,
  type BackupEntry,
  type BackupGrammar,
  type BackupGrammarSentence,
  type BackupSchedule,
  type BackupTag,
  type BackupText,
  type BackupWord,
} from '@/lib/transfer/backup'
import {
  CardDirectionEnum,
  FsrsRatingEnum,
  FsrsStateEnum,
  SegmentsTypeEnum,
} from '@/server/db/schema'
import { Value } from '@sinclair/typebox/value'
import { t, type Static, type TSchema } from 'elysia'
import { GrammarDto } from '../grammar/grammar.schema'
import { oneOf } from '../schema'
import { explainedSentence, textHelp } from '../sentence.schema'
import { TagDto } from '../tags/tags.schema'
import { TrainingDto } from '../training/training.schema'
import { WordListDto } from '../word-lists/word-lists.schema'

const items = t.Optional(t.Array(t.Unknown()))

export const BackupDto = {
  /** A piece of a backup. Its items are checked one by one, so that a damaged one hides no other. */
  part: t.Object({
    tags: items,
    words: items,
    knownWords: items,
    texts: items,
    skippedWords: items,
    lists: items,
    grammar: items,
    grammarSentences: items,
    training: items,
  }),
} as const
export namespace BackupDto {
  export type Part = Static<typeof BackupDto.part>
}

/** For entries whose source is not known: neither from the dictionary nor from AI. */
const UNKNOWN_SOURCE = 'backup'

const visible = (maxLength: number) => t.String({ pattern: '\\S', maxLength })
const schemas = {
  boolean: t.Boolean(),
  definitions: t.Array(visible(2000), { minItems: 1, maxItems: 200 }),
  direction: oneOf(CardDirectionEnum),
  explained: explainedSentence,
  example: t.Object({
    charText: visible(1000),
    pinyinText: t.String({ maxLength: 5000 }),
    translation: t.String({ maxLength: 5000 }),
  }),
  hanzi: visible(500),
  help: textHelp,
  note: t.String({ maxLength: MAX_NOTE_LENGTH }),
  amount: t.Number({ minimum: 0 }),
  whole: t.Integer({ minimum: 0 }),
  origin: oneOf(TextOrigins),
  pinyin: visible(3000),
  pos: oneOf(SegmentsTypeEnum),
  rating: oneOf(FsrsRatingEnum),
  shortText: visible(100),
  state: oneOf(FsrsStateEnum),
  tagName: TagDto.input.post.properties.name,
  color: t.String({ format: 'hex-color' }),
  emoji: t.String({ maxLength: 32 }),
  grammarPoint: GrammarDto.pointId,
  grammarState: GrammarDto.state,
  grammarSentence: GrammarDto.sentence,
  training: TrainingDto.item,
  listName: WordListDto.input.post.properties.name,
  title: visible(MAX_TITLE_LENGTH),
  content: visible(MAX_TEXT_LENGTH),
} as const satisfies Record<string, TSchema>

type Fields = Record<string, unknown>
const toFields = (value: unknown): Fields =>
  typeof value === 'object' && value !== null ? (value as Fields) : {}
const toList = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : []

/** The value if it fits, otherwise undefined. */
function read<K extends keyof typeof schemas>(
  kind: K,
  value: unknown,
): Static<(typeof schemas)[K]> | undefined {
  const schema: TSchema = schemas[kind]
  if (!Value.Check(schema, value)) return undefined
  return Value.Clean(schema, Value.Clone(value)) as Static<(typeof schemas)[K]>
}

function readTime(value: unknown): Date | undefined {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT/.test(value))
    return undefined
  const time = new Date(value)
  return Number.isNaN(time.getTime()) ? undefined : time
}

/** Undefined if one of the values is, as they only make sense together. */
function complete<T extends object>(values: {
  [K in keyof T]: T[K] | undefined
}): T | undefined {
  return Object.values(values).includes(undefined) ? undefined : (values as T)
}

export function readName(
  item: unknown,
): Pick<BackupEntry, 'charText' | 'pinyinText'> | undefined {
  const { charText, pinyinText } = toFields(item)
  return complete({
    charText: read('hanzi', charText),
    pinyinText: read('pinyin', pinyinText),
  })
}

function readEntry(item: unknown): BackupEntry | undefined {
  const name = readName(item)
  if (!name) return undefined
  const { definitions, example, measureWord, source } = toFields(item)
  return {
    ...name,
    definitions: read('definitions', definitions) ?? [],
    example: read('example', example),
    measureWord: read('shortText', measureWord) ?? null,
    source: read('shortText', source) ?? UNKNOWN_SOURCE,
  }
}

function readSchedule(item: unknown): BackupSchedule | undefined {
  const saved = toFields(item)
  if (saved.model !== SCHEDULE_MODEL) return undefined
  const schedule = complete<BackupSchedule>({
    model: SCHEDULE_MODEL,
    due: readTime(saved.due),
    stability: read('amount', saved.stability),
    stabilityFast: read('amount', saved.stabilityFast),
    difficulty: read('amount', saved.difficulty),
    scheduledDays: read('amount', saved.scheduledDays),
    learningSteps: read('whole', saved.learningSteps),
    reps: read('whole', saved.reps),
    lapses: read('whole', saved.lapses),
    state: read('state', saved.state),
    lastReview: saved.lastReview === null ? null : readTime(saved.lastReview),
  })
  const isNew = schedule?.lastReview === null
  // the model cannot continue with a schedule that contradicts itself
  if (!schedule || isNew !== (schedule.reps === 0)) return undefined
  if (isNew !== (schedule.state === 'new')) return undefined
  return schedule
}

/** Of an answer, only these two say something that cannot be calculated. */
export type ReadAnswer = Pick<BackupAnswer, 'rating' | 'reviewedAt'> &
  Partial<BackupAnswer>
export type ReadDirection = Omit<BackupDirection, 'schedule' | 'history'> & {
  /** Undefined if it must be calculated from the answers. */
  schedule?: BackupSchedule
  history: ReadAnswer[]
}

function readAnswer(item: unknown): ReadAnswer | undefined {
  const saved = toFields(item)
  const answer = complete({
    rating: read('rating', saved.rating),
    reviewedAt: readTime(saved.reviewedAt),
  })
  return (
    answer && {
      ...answer,
      elapsedDays: read('amount', saved.elapsedDays),
      scheduledDays: read('amount', saved.scheduledDays),
      state: read('state', saved.state),
      stateAfter: read('state', saved.stateAfter),
    }
  )
}

function readDirection(item: unknown): ReadDirection | undefined {
  const saved = toFields(item)
  const direction = read('direction', saved.direction)
  if (!direction) return undefined
  return {
    direction,
    isActive: read('boolean', saved.isActive) ?? true,
    schedule: readSchedule(saved.schedule),
    history: toList(saved.history)
      .flatMap((answer) => readAnswer(answer) ?? [])
      .toSorted((a, b) => a.reviewedAt.getTime() - b.reviewedAt.getTime()),
  }
}

export type ReadWord = Omit<BackupWord, 'directions'> & {
  directions: ReadDirection[]
}

export function readWord(item: unknown, now: Date): ReadWord | undefined {
  const entry = readEntry(item)
  if (!entry) return undefined
  const saved = toFields(item)
  const directions = toList(saved.directions).flatMap(
    (direction) => readDirection(direction) ?? [],
  )
  return {
    ...entry,
    segments: toList(saved.segments).flatMap((segment) => {
      const part = readEntry(segment)
      const pos = read('pos', toFields(segment).pos) ?? 'unknown'
      return part ? { ...part, pos } : []
    }),
    note: read('note', saved.note) ?? null,
    noteChangedAt: readTime(saved.noteChangedAt) ?? now,
    addedAt: readTime(saved.addedAt) ?? now,
    tags: toList(saved.tags).flatMap((name) => read('tagName', name) ?? []),
    isKnown: read('boolean', saved.isKnown) ?? false,
    directions: [
      ...new Map(directions.map((row) => [row.direction, row])).values(),
    ],
  }
}

export function readTag(
  item: unknown,
): (Pick<BackupTag, 'name' | 'emoji'> & { color?: string }) | undefined {
  const saved = toFields(item)
  const name = read('tagName', saved.name)
  if (!name) return undefined
  return {
    name,
    color: read('color', saved.color),
    emoji: read('emoji', saved.emoji) ?? null,
  }
}

export function readText(item: unknown, now: Date): BackupText | undefined {
  const saved = toFields(item)
  const content = read('content', saved.content)
  if (!content) return undefined
  const updatedAt = readTime(saved.updatedAt)
  return {
    content,
    title: read('title', saved.title) ?? null,
    origin: read('origin', saved.origin) ?? 'user',
    isDaily: read('boolean', saved.isDaily) ?? false,
    finishedAt: readTime(saved.finishedAt) ?? null,
    createdAt: readTime(saved.createdAt) ?? null,
    updatedAt: updatedAt ?? now,
    help: read('help', saved.help) ?? null,
    explanations: toList(saved.explanations).flatMap(
      (explained) => read('explained', explained) ?? [],
    ),
  }
}

/** One word after the other, each with the name of its section, if any. */
export function readList(item: unknown) {
  const saved = toFields(item)
  const name = read('listName', saved.name)
  if (!name) return undefined
  const readWords = (words: unknown, section?: string) =>
    toList(words).flatMap((word) => {
      const { charText, pinyinText } = toFields(word)
      const text = read('hanzi', charText)
      if (!text) return []
      return { charText: text, pinyinText: read('pinyin', pinyinText), section }
    })
  const sections = toList(saved.sections).map((section) => ({
    name: read('listName', toFields(section).name),
    words: toFields(section).words,
  }))
  return {
    name,
    sections: sections.flatMap((section) => section.name ?? []),
    words: [
      ...readWords(saved.words),
      ...sections.flatMap(({ name, words }) => readWords(words, name)),
    ],
  }
}

export function readSkipped(item: unknown) {
  const name = readName(item)
  const until = readTime(toFields(item).until)
  return name && until && { ...name, until }
}

export function readGrammar(item: unknown): BackupGrammar | undefined {
  const saved = toFields(item)
  return complete({
    point: read('grammarPoint', saved.point),
    state: read('grammarState', saved.state),
  })
}

export const readTraining = (item: unknown) => read('training', item)

export function readGrammarSentence(
  item: unknown,
  now: Date,
): BackupGrammarSentence | undefined {
  const sentence = read('grammarSentence', item)
  return (
    sentence && {
      ...sentence,
      createdAt: readTime(toFields(item).createdAt) ?? now,
    }
  )
}
