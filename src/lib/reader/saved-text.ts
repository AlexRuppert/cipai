import { cutText, type ChosenReadings } from './reading'

/** That a user can keep. */
export const MAX_SAVED_TEXTS = 50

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
  text: string
  /** Of the other texts, by their id. */
  places: Record<number, Place>
}

const NEW_PLACE: Place = { readings: {}, position: 0 }

export const EMPTY_TEXT: SavedText = {
  id: null,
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
  { id, text }: Pick<SavedText, 'id' | 'text'>,
): SavedText {
  const { readings, position } = saved
  const places =
    saved.id === null
      ? saved.places
      : { ...saved.places, [saved.id]: { readings, position } }
  const place = (id !== null && places[id]) || NEW_PLACE
  return { ...saved, id, text, ...place, places }
}

interface KeptText {
  id: number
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
  return { ...saved, places, text: isSame ? saved.text : current.content }
}

/** Characters before the found text that are still shown. */
const CONTEXT = 8

/** The texts with every searched word. Each has its first line as title, and what follows. */
export function findTexts<T extends KeptText>(
  texts: T[],
  query: string,
): (T & { title: string; excerpt: string })[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  return texts
    .filter(({ content }) => {
      const lower = content.toLowerCase()
      return terms.every((term) => lower.includes(term))
    })
    .map((text) => {
      const [title = '', ...lines] = text.content.trim().split(/\s*\n\s*/)
      const rest = lines.join(' ')
      // a long line is cut off on the screen, so what was found starts the second one
      const line = title.length > 20 ? text.content : rest
      const at = terms.length ? line.toLowerCase().indexOf(terms[0]!) : -1
      const from = Math.max(0, at - CONTEXT)
      const excerpt = at < 0 ? rest : (from ? '…' : '') + line.slice(from)
      return { ...text, title, excerpt: excerpt.slice(0, 100) }
    })
}
