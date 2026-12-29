/** How the user wants a text that AI writes. Kept with the account. */
export const TextKinds = [
  'story',
  'dialogue',
  'message',
  'facts',
  'diary',
  'letter',
  'review',
  'instructions',
  'news',
  'interview',
  'post',
  'advertisement',
  'joke',
  'fable',
  'mystery',
  'sciencefiction',
] as const
export type TextKind = (typeof TextKinds)[number]

/** Which of the words being learned come into a text. */
export const WordSources = ['shaky', 'forgotten', 'recent', 'tags'] as const
export type WordSource = (typeof WordSources)[number]

/** How many words of a sort a text has, for its length. */
export const WordAmounts = ['none', 'few', 'some', 'many'] as const
export type WordAmount = (typeof WordAmounts)[number]

/** Who chooses the grammar points: nobody, the app, AI or the user. */
export const GrammarModes = ['none', 'suggested', 'ai', 'own'] as const
export type GrammarMode = (typeof GrammarModes)[number]

export interface TextWishes {
  /** In characters; AI only gets near it. */
  length: number
  /** Words that are being learned. */
  learning: WordAmount
  /** Words that are not in the library yet. */
  newWords: WordAmount
  source: WordSource
  /** For the source "tags": words with any of them. */
  tagIds: number[]
  kind: TextKind
  /** The points of "own" are not kept. */
  grammar: GrammarMode
}

/**
 * How many words "few", "some" and "many" are, from the shortest text on. Each word should come
 * twice, and about 95% of a text must be known to read it without help. In a long text, words
 * come more often instead of ever more of them.
 */
const AMOUNTS: {
  length: number
  learning: [number, number, number]
  newWords: [number, number, number]
}[] = [
  { length: 50, learning: [1, 2, 3], newWords: [1, 2, 3] },
  { length: 100, learning: [2, 3, 6], newWords: [1, 3, 4] },
  { length: 150, learning: [3, 5, 10], newWords: [2, 4, 6] },
  { length: 300, learning: [6, 10, 16], newWords: [3, 6, 10] },
  { length: 500, learning: [8, 14, 22], newWords: [4, 8, 14] },
  { length: 800, learning: [10, 18, 30], newWords: [6, 12, 20] },
]

export const TEXT_LENGTHS = AMOUNTS.map(({ length }) => length)

/** The numbers of words for the length of the text. */
export function wordCounts({
  length,
  learning,
  newWords,
}: Pick<TextWishes, 'length' | 'learning' | 'newWords'>) {
  // a length that is no longer offered may still be saved
  const row = AMOUNTS.findLast((row) => row.length <= length) ?? AMOUNTS[0]!
  const pick = (counts: number[], amount: WordAmount) =>
    counts[WordAmounts.indexOf(amount) - 1] ?? 0
  return {
    learning: pick(row.learning, learning),
    newWords: pick(row.newWords, newWords),
  }
}

export const MAX_LEARNING_WORDS = Math.max(
  ...AMOUNTS.flatMap(({ learning }) => learning),
)
/** With more, a text of 150 characters becomes a list of examples. */
export const MAX_GRAMMAR_POINTS = 3
export const MAX_WISHED_TAGS = 50
export const MAX_TOPIC_LENGTH = 60

/** With fewer known words, hardly any text would be readable. */
export const MIN_KNOWN_WORDS = 30

export const DEFAULT_TEXT_WISHES: Readonly<TextWishes> = {
  length: 150,
  learning: 'some',
  newWords: 'few',
  source: 'shaky',
  tagIds: [],
  kind: 'story',
  grammar: 'suggested',
}

/** Those at hand; the others are in a menu. */
export const QUICK_KINDS: readonly TextKind[] = ['story', 'dialogue', 'message']

export const KINDS: Record<
  TextKind,
  {
    label: string
    detail: string
    /** For AI, which gets only that of the chosen kind. */
    guide: string
  }
> = {
  story: {
    label: 'Story',
    detail: 'Something happens, with a small surprise',
    guide: 'a small point or surprise at the end',
  },
  dialogue: {
    label: 'Dialogue',
    detail: 'Two people talk',
    guide: 'one line per turn, starting with the speaker and ：',
  },
  message: {
    label: 'Message',
    detail: 'A chat message to a friend',
    guide: 'as sent to a friend',
  },
  facts: {
    label: 'Facts',
    detail: 'Something true about the topic',
    guide: 'true and concrete',
  },
  diary: {
    label: 'Diary',
    detail: 'One day, told by the person who lived it',
    guide: 'first person, one day, with feelings',
  },
  letter: {
    label: 'Letter or email',
    detail: 'With a greeting and an ending',
    guide: 'letter or email with greeting, reason for writing and closing',
  },
  review: {
    label: 'Review',
    detail: 'What was good or bad about a place or product',
    guide: 'of an invented place or product, with reasons and a verdict',
  },
  instructions: {
    label: 'Recipe or instructions',
    detail: 'How to make or do something, step by step',
    guide: 'recipe or how-to that really works, step by step',
  },
  news: {
    label: 'News report',
    detail: 'An invented event',
    guide: 'invented small event, sober style, no real people or companies',
  },
  interview: {
    label: 'Interview',
    detail: 'Questions to an invented person',
    guide:
      'with an invented person; one line per turn, starting with the speaker and ：',
  },
  post: {
    label: 'Social media post',
    detail: 'Casual, as one would post it',
    guide: 'social media post, casual and lively',
  },
  advertisement: {
    label: 'Advertisement',
    detail: 'For an invented product',
    guide: 'for an invented product, playful',
  },
  joke: {
    label: 'Joke',
    detail: 'Short and funny',
    guide:
      'funny short scene whose punch line works in Chinese and with these words',
  },
  fable: {
    label: 'Fairy tale or fable',
    detail: 'Animals or magic, with a lesson',
    guide: 'fairy tale or fable; the lesson shows in what happens',
  },
  mystery: {
    label: 'Mystery',
    detail: 'A small riddle that is solved at the end',
    guide: 'a small puzzle with fair clues, solved at the end',
  },
  sciencefiction: {
    label: 'Science fiction',
    detail: 'The future, robots or space',
    guide: 'one idea about the future, told through an everyday scene',
  },
}

export const AMOUNT_LABELS: Record<WordAmount, string> = {
  none: 'None',
  few: 'Few',
  some: 'Some',
  many: 'Many',
}

export const GRAMMAR_MODE_LABELS: Record<GrammarMode, string> = {
  none: 'None',
  suggested: 'Suggested',
  ai: 'AI decides',
  own: 'My choice',
}

export const SOURCE_LABELS: Record<WordSource, string> = {
  shaky: 'Least known',
  forgotten: 'Often forgotten',
  recent: 'Last reviewed',
  tags: 'With tags',
}

/** Suggestions for the topic, which the user can also type. */
export const TOPICS = [
  'Food',
  'Travel',
  'Work',
  'Family',
  'Weather',
  'A funny mishap',
]
