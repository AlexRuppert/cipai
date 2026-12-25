/** Enough for a memory aid, and short enough to read during a review. */
export const MAX_NOTE_LENGTH = 500

/** The note as it is stored: plain text with line breaks, or null for none. */
export function cleanNote(text: string | null): string | null {
  const cleaned = (text ?? '')
    .replaceAll(/\r\n?/g, '\n')
    .replaceAll(/[^\P{Cc}\n\t]/gu, '')
    .replaceAll(/\n\s*\n/g, '\n\n')
    .trim()
  return cleaned || null
}

const comparable = (text: string) => text.normalize('NFC').toLowerCase()

/** Whether the note has every typed word, in any order. */
export function matchesNote(note: string, query: string): boolean {
  const words = comparable(query).split(/\s+/).filter(Boolean)
  const text = comparable(note)
  return words.length > 0 && words.every((word) => text.includes(word))
}

/** What the server knows about the note of a card. */
export interface SavedNote {
  note: string | null
  /** Changes with the note, which tells the newer of two versions. */
  updatedAt: Date
}

/** The newer of the note loaded with a card and the one saved since then, if any. */
export const newerNote = (loaded: SavedNote, saved?: SavedNote) =>
  saved && saved.updatedAt > loaded.updatedAt ? saved.note : loaded.note

/** Starts the line of a note that AI wrote. Without it, the line is the user's own. */
export const AI_MARK = '🤖'

const isAiLine = (line: string) => line.trimStart().startsWith(AI_MARK)

export const hasMemoryAid = (note: string) => note.split('\n').some(isAiLine)

/** Replaces only the line that AI wrote before; the user's own text stays as it is. */
export function withMemoryAid(note: string, aid: string): string {
  const line = `${AI_MARK} ${aid}`
  const lines = note.split('\n')
  const index = lines.findIndex(isAiLine)
  if (index >= 0) return lines.with(index, line).join('\n')
  const own = note.trimEnd()
  return own ? `${own}\n${line}` : line
}

/** The lines of a note, without the mark of those that AI wrote. */
export const linesOf = (note: string) =>
  note
    .split('\n')
    .map((line) =>
      isAiLine(line)
        ? { text: line.trimStart().slice(AI_MARK.length).trim(), isAi: true }
        : { text: line, isAi: false },
    )
