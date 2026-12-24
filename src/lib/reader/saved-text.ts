import { isHanzi, toSearchPinyin } from '../dictionary/pinyin'
import { cutText, type ChosenReadings } from './reading'

/** That a user can keep. */
export const MAX_SAVED_TEXTS = 50
export const MAX_TITLE_LENGTH = 100

export const PINYIN_MODES = ['all', 'unknown', 'none'] as const
export type PinyinMode = (typeof PINYIN_MODES)[number]

/** How the user left a text. */
interface Place {
  readings: ChosenReadings
  /** How far the text was scrolled, in pixels. */
  position: number
}

/** How texts are shown; the same for all of them. */
interface Display {
  pinyin: PinyinMode
  /** Reads each word aloud that is tapped. */
  sound: boolean
  /** Colors the characters by tone. */
  tones: boolean
  /** Shows how well each word is known. */
  levels: boolean
}

/** The open text of the reader. */
export interface SavedText extends Place, Display {
  /** Null while it is only on this device. */
  id: number | null
  /** Empty if the user gave none. */
  title: string
  text: string
  /** Of the other texts, by their id. */
  places: Record<number, Place>
}

const NEW_PLACE: Place = { readings: {}, position: 0 }

export const EMPTY_TEXT: SavedText = {
  id: null,
  title: '',
  text: '',
  ...NEW_PLACE,
  places: {},
  pinyin: 'unknown',
  sound: true,
  tones: true,
  levels: true,
}

type Stored<T> = Partial<Record<keyof T, unknown>> | null | undefined

function parsePlace(saved: Stored<Place>): Place {
  const readings = Object.entries(saved?.readings ?? {}).filter(
    (entry): entry is [string, number] => typeof entry[1] === 'number',
  )
  return {
    readings: Object.fromEntries(readings),
    position: typeof saved?.position === 'number' ? saved.position : 0,
  }
}

/** Whatever was stored, the result is usable. */
export function parseSavedText(stored: string | null): SavedText {
  try {
    const saved: Stored<SavedText> = JSON.parse(stored ?? 'null')
    if (typeof saved?.text !== 'string') return EMPTY_TEXT
    const isOn = (key: 'sound' | 'tones' | 'levels') =>
      typeof saved[key] === 'boolean' ? saved[key] : EMPTY_TEXT[key]
    const places = Object.entries(saved.places ?? {}).map(
      ([id, place]: [string, Stored<Place>]) => [id, parsePlace(place)],
    )
    return {
      id: typeof saved.id === 'number' ? saved.id : null,
      title: typeof saved.title === 'string' ? saved.title : '',
      text: saved.text,
      ...parsePlace(saved),
      places: Object.fromEntries(places),
      pinyin: PINYIN_MODES.find((m) => m === saved.pinyin) ?? EMPTY_TEXT.pinyin,
      sound: isOn('sound'),
      tones: isOn('tones'),
      levels: isOn('levels'),
    }
  } catch {
    return EMPTY_TEXT
  }
}

/** Opens another text where the user left it, and remembers the place in this one. */
export function switchText(
  saved: SavedText,
  { id, title, text }: Pick<SavedText, 'id' | 'title' | 'text'>,
): SavedText {
  const { readings, position } = saved
  const places =
    saved.id === null
      ? saved.places
      : { ...saved.places, [saved.id]: { readings, position } }
  const place = (id !== null && places[id]) || NEW_PLACE
  return { ...saved, id, title, text, ...place, places }
}

interface KeptText {
  id: number
  title: string | null
  content: string
}

/** Follows what was changed or deleted on another device. */
export function followTexts(saved: SavedText, texts: KeptText[]): SavedText {
  const isKept = new Set(texts.map(({ id }) => String(id)))
  const places = Object.fromEntries(
    Object.entries(saved.places).filter(([id]) => isKept.has(id)),
  )
  if (saved.id === null) return { ...saved, places }
  const current = texts.find(({ id }) => id === saved.id)
  if (!current) return { ...saved, places, id: null }
  const isSame = cutText(saved.text) === current.content
  return {
    ...saved,
    places,
    title: current.title ?? '',
    text: isSame ? saved.text : current.content,
  }
}

/** Characters before the found text that are still shown. */
const CONTEXT = 8
const EXCERPT_LENGTH = 100
/** Of the first line, for a text without a title. */
const HEADING_LENGTH = 20

interface SearchableText {
  title: string | null
  content: string
  /** As the server sends it; missing for a text that is not saved. */
  pinyin?: string
}

/** The pinyin without gaps, and where each syllable starts in it and in the content. */
function joinPinyin(pinyin: string, hasTones: boolean) {
  let joined = ''
  const starts = new Map<number, number>()
  pinyin.split(' ').forEach((syllable, index) => {
    if (syllable) {
      starts.set(joined.length, index)
      joined += hasTones ? syllable : syllable.replace(/\d/, '')
      // so that nothing is found across punctuation
    } else if (!joined.endsWith('|')) joined += '|'
  })
  return { joined, starts }
}

type JoinedPinyin = Record<'tones' | 'noTones', ReturnType<typeof joinPinyin>>
/** Searching while typing would otherwise join all texts again for each letter. */
const joinedPinyin = new WeakMap<SearchableText, JoinedPinyin>()

/** Where the pinyin is in the content, or -1. It starts with a whole syllable. */
function findPinyin(text: SearchableText, query: string): number {
  const { pinyin, hasTones } = toSearchPinyin(query)
  // one letter would find nearly every text
  if (!text.pinyin || pinyin.length < 2) return -1
  let both = joinedPinyin.get(text)
  if (!both) {
    both = {
      tones: joinPinyin(text.pinyin, true),
      noTones: joinPinyin(text.pinyin, false),
    }
    joinedPinyin.set(text, both)
  }
  const { joined, starts } = hasTones ? both.tones : both.noTones
  let at = joined.indexOf(pinyin)
  while (at >= 0 && !starts.has(at)) at = joined.indexOf(pinyin, at + 1)
  return at < 0 ? -1 : starts.get(at)!
}

/**
 * Where the text has what is searched, or -1: every word as written, or the pinyin. What is
 * in the title counts as found at the start.
 */
function findIn(text: SearchableText, query: string): number {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  const content = text.content.toLowerCase()
  const title = text.title?.toLowerCase() ?? ''
  // pinyin next to Hanzi is a word of its own; otherwise spaces may separate syllables
  const isMixed = terms.some(isHanzi)
  const places = terms.map((term) => {
    if (title.includes(term)) return 0
    const at = content.indexOf(term)
    return at < 0 && isMixed && !isHanzi(term) ? findPinyin(text, term) : at
  })
  if (places.every((at) => at >= 0)) return places[0] ?? 0
  return isMixed ? -1 : findPinyin(text, query)
}

const inOneLine = (text: string) => text.trim().replaceAll(/\s*\n\s*/g, ' ')

/** How the content starts, for a text without a title: its first line or a part of it. */
function startOf(content: string) {
  const start = content.length - content.trimStart().length
  const [line = ''] = content.slice(start).split('\n', 1)
  if (line.trimEnd().length <= HEADING_LENGTH)
    return { heading: line.trim(), end: start + line.length }
  // not inside an emoji
  const part = line.slice(0, HEADING_LENGTH).replace(/[\uD800-\uDBFF]$/, '')
  return { heading: `${part}…`, end: start + part.length }
}

/** The texts that are found, each with a heading and an excerpt of what it does not show. */
export function findTexts<T extends SearchableText>(
  texts: T[],
  query: string,
): (T & { heading: string; excerpt: string })[] {
  return texts.flatMap((text) => {
    const at = findIn(text, query)
    if (at < 0) return []
    const { heading, end } = text.title
      ? { heading: text.title, end: 0 }
      : startOf(text.content)
    // what was found is shown, unless it is already in the heading
    const from = Math.max(end, at < end ? 0 : at - CONTEXT)
    const excerpt = inOneLine(text.content.slice(from, from + EXCERPT_LENGTH))
    return [{ ...text, heading, excerpt: (from > end ? '…' : '') + excerpt }]
  })
}
