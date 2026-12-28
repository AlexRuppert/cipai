export interface CatalogueEntry {
  id: string
  title: string
  /** "把 + object + verb + result/了": Chinese words are fixed, the rest are slots. */
  pattern: string
  /**
   * Words whose card links to this point: those it is about, not all that it contains. "得|de5" is
   * only the entry with this reading, for characters that have several.
   */
  words: string[]
  /** HSK, roughly. */
  level: number
  /** English that one would search for, such as "passive", as the title says it differently. */
  terms?: string[]
}

export interface Chapter {
  title: string
  points: CatalogueEntry[]
}

/** All Chinese is plain; docs/grammar-catalogue.md has the rules for writing it. */
interface Point {
  id: string
  summary: string
  explanation: string
  /** The words to know for this pattern. */
  words: string[]
  examples: { zh: string; en: string }[]
  /** More sentences like the examples, which only practice asks about. */
  practice?: { zh: string; en: string }[]
  mistakes: Mistake[]
  compare?: { id: string; difference: string }[]
  /** For the editor, not the learner: what textbooks or speakers disagree about. */
  doubts?: string
}

interface Mistake {
  wrong: string
  right: string
  /** What the right sentence means. */
  en: string
  why: string
}

/** The texts are plain. `marked` has all their Chinese once more, with pinyin and parts. */
export interface GrammarPoint extends Point {
  /** "把门关上" → "把|ba3|把 门|men2|object 关|guan1|verb 上|shang4|result" */
  marked: Record<string, string>
}

export interface MarkedWord {
  text: string
  /** Empty for punctuation. */
  pinyin: string
  /** Of the pattern, such as 把 or object. */
  part?: string
}

/** Chinese inside an English text. */
export const CHINESE = /\p{Script=Han}+/gu

export const hasHanzi = (text: string) => /\p{Script=Han}/u.test(text)

export const readWords = (marked: string): MarkedWord[] =>
  marked
    .trim()
    // slots such as "question word" and "verb 1" have spaces too
    .split(/\s+(?!(?:[a-z]+|\d)(?:\s|$))/)
    .map((item) => {
      const [text = '', pinyin = '', part] = item.split('|')
      return { text, pinyin, ...(part && { part }) }
    })

export const joinWords = (words: MarkedWord[]) =>
  words.map(({ text }) => text).join('')

/** What a pattern consists of: "把 + object + result/了" has 把, object, result, 了. */
export const partsOf = (pattern: string) =>
  pattern
    .split(/[+,/()…]/)
    .map((part) => part.trim())
    .filter(Boolean)

/** All texts in English, which may have Chinese in them. */
export const textsOf = ({ summary, explanation, mistakes, compare }: Point) => [
  summary,
  explanation,
  ...mistakes.map(({ why }) => why),
  ...(compare ?? []).map(({ difference }) => difference),
]

/** Everything that practice can ask about, apart from the mistakes. */
export const practicedIn = ({
  examples,
  practice = [],
}: Pick<Point, 'examples' | 'practice'>) => [...examples, ...practice]

/** Sentences that show the pattern. */
export const correctOf = (point: Point) => [
  ...practicedIn(point).map(({ zh }) => zh),
  ...point.mistakes.map(({ right }) => right),
]

export const allChinese = (point: Point) => [
  ...new Set([
    ...correctOf(point),
    ...point.mistakes.map(({ wrong }) => wrong),
    ...point.words,
    ...textsOf(point).flatMap((text) => text.match(CHINESE) ?? []),
  ]),
]

/** Without the sentences that only practice has. */
export const shownChinese = (point: Point) =>
  allChinese({ ...point, practice: [] })

export interface TextPiece {
  text: string
  isChinese: boolean
}

/** Separates the Chinese of a text or pattern from the rest. */
export function splitChinese(text: string): TextPiece[] {
  return text
    .split(/(\p{Script=Han}+)/u)
    .map((piece, index) => ({ text: piece, isChinese: index % 2 === 1 }))
    .filter((piece) => piece.text)
}

export interface WordGroup<T extends MarkedWord = MarkedWord> {
  words: T[]
  /** Of the pattern: a word that is always there, or what fills a slot. */
  kind?: 'fixed' | 'slot'
  /** Of a slot, such as "object". */
  label?: string
  /** Punctuation that must stay on the same line. */
  after: string
}

/** Neighbors that fill the same slot belong together. */
export function groupWords<T extends MarkedWord>(words: T[]): WordGroup<T>[] {
  const groups: WordGroup<T>[] = []
  let previousPart: string | undefined
  for (const word of words) {
    const last = groups.at(-1)
    // Hanzi whose pinyin is unknown are still words
    if (!word.pinyin && !hasHanzi(word.text) && last) {
      last.after += word.text
      previousPart = undefined
      continue
    }
    if (last && word.part && word.part === previousPart) last.words.push(word)
    else
      groups.push({
        words: [word],
        after: '',
        ...(word.part &&
          (hasHanzi(word.part)
            ? { kind: 'fixed' }
            : { kind: 'slot', label: word.part })),
      })
    previousPart = word.part
  }
  return groups
}

interface Entry {
  charText: string
  pinyinText: string
}

const withoutTones = (pinyin: string) => pinyin.replaceAll(/\d/g, '')

/** The entry with this reading, or the most frequent one, as the pinyin of AI may differ in a tone. */
export const findEntry = <T extends Entry>(
  { text, pinyin }: MarkedWord,
  entries: readonly T[],
): T | undefined => {
  const same = entries.filter(({ charText }) => charText === text)
  return (
    same.find(({ pinyinText }) => pinyinText === pinyin) ??
    same.find(
      ({ pinyinText }) => withoutTones(pinyinText) === withoutTones(pinyin),
    ) ??
    same[0]
  )
}

/** Everyone who reads about grammar knows them, so they never count as missing. */
const BASIC_WORDS = new Set(
  '我 你 他 她 的 了 不 没 是 有 在 都 也 很 好 吗 呢 这 那 什么 谁 哪儿 个 一 人 来 去 上 下 会 叫'.split(
    ' ',
  ),
)
export const isBasicWord = (text: string) => BASIC_WORDS.has(text)

/** The words that a point needs, each once. */
export const neededWords = (point: GrammarPoint): MarkedWord[] => [
  ...new Map(
    point.words
      .flatMap((word) => readWords(point.marked[word] ?? word))
      .map(({ text, pinyin }) => [text, { text, pinyin }]),
  ).values(),
]

/** The points to show at the card of a word, the easiest first. */
export const pointsAbout = (
  { charText, pinyinText }: Entry,
  chapters: Chapter[],
): CatalogueEntry[] =>
  chapters
    .flatMap(({ points }) => points)
    .filter(({ words }) =>
      words.some((item) => {
        const [word, reading] = item.split('|')
        return word === charText && (!reading || reading === pinyinText)
      }),
    )
    .sort((a, b) => a.level - b.level)

const DOUBLED = /(\p{Script=Han}{1,2})[一了]?\1/u
const DURATION = /了.*[年月天周久分时]|[年月天周久分时].*了/u
/**
 * Seen by the form of the sentence, because the words of the catalogue are only some of those
 * possible, or are in nearly every sentence.
 */
const FORMS: Record<string, RegExp> = {
  'a-not-a': /(\p{Script=Han})[不没]\1/u,
  appear: /了/u,
  'call-that': /还.*呢/u,
  'day-by-day': /一(\p{Script=Han})比一\1/u,
  'double-no': /[不没].*不/u,
  duration: DURATION,
  'duration-since': DURATION,
  'duration-until-now': DURATION,
  extremely: /[极死]了|得很/u,
  'hao-ma': /[好以行]吗|怎么样/u,
  'if-so-be-it': /(\p{Script=Han}{1,4})就\1/u,
  'in-respect': /在.*[上中下]|方面/u,
  'like-it-or-not': /也得.*也得/u,
  'neither-nor': /不.*不/u,
  'not-even-one': /一.*[也都].*[不没]/u,
  'nothing-to': /有什么/u,
  'passive-without-bei': /[了完好]/u,
  potential: /[得不]/u,
  result: /[完好懂错到见住掉破坏光死满开走清干]/u,
  rhetorical: /不是.*吗|谁|哪|怎么/u,
  separable:
    /见.+面|帮.+忙|睡.+觉|结.+婚|离.+婚|洗.+澡|生.+气|聊.+天|跳.+舞|唱.+歌|上.+[课班学]|下.+[课班]|放.+假|请.+[假客]|吃.+[饭亏]|考.+试|毕.+业|理.+发|散.+步|开.+[车会玩]/u,
  'true-but': /(\p{Script=Han}{1,4})是\1/u,
  'two-objects': /[给送教借问]|告诉/u,
  'verb-series': /[来去]/u,
  'whatever-you': /(谁|什么|哪|怎么|多少|几).*\1/u,
  'adjective-double': DOUBLED,
  'measure-double': DOUBLED,
  'verb-double': DOUBLED,
  // an object can stand inside: 下起雨来
  qilai: /起.*来/u,
  chulai: /出.*来/u,
}

/** Found in any sentence, so there is nothing to look for. */
const ANYWHERE = new Set([
  'topic-first',
  'description-order',
  'time-position',
  'no-shi',
  'de-possession',
  'measure-words',
])

/** The points that a sentence could contain. Rather too many: it only rules out what is unlikely. */
export const pointsPossibleIn = (
  sentence: string,
  chapters: Chapter[],
): CatalogueEntry[] =>
  chapters
    .flatMap(({ points }) => points)
    .filter(({ id, pattern, words }) => {
      const form = FORMS[id]
      if (form) return form.test(sentence)
      const signs = words.length
        ? words.map((word) => word.split('|')[0] ?? '')
        : (pattern.match(CHINESE) ?? [])
      return ANYWHERE.has(id) || signs.some((sign) => sentence.includes(sign))
    })

/** Of the easiest level, only these are worth a word in the explanation of a sentence. */
const WORTH_SAYING = new Set(['bi', 'not-as', 'while'])
/** Clear as soon as one knows what the words mean, or known to everyone who reads a text. */
const OBVIOUS = new Set(
  `no-shi ne-and-you ba-guess hao-ma yijing before-after de-shihou about-number every
  parts-and-times keyi yinggai keneng from-to because although if first-then not-only or
  about-topic firstly a-tone again hai-still`.split(/\s+/),
)
/** Whether AI may explain the point in a sentence that has it. */
export const isWorthSaying = ({ id, level }: CatalogueEntry) =>
  WORTH_SAYING.has(id) || (level > 1 && !OBVIOUS.has(id))

/** Chapters with only the points that fit; those without any are left out. */
export const filterChapters = (
  chapters: Chapter[],
  isShown: (entry: CatalogueEntry) => boolean,
): Chapter[] =>
  chapters
    .map(({ title, points }) => ({ title, points: points.filter(isShown) }))
    .filter(({ points }) => points.length > 0)
