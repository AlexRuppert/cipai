import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'

export interface ExportedWord {
  charText: string
  pinyinText: string
  definitions: string[]
  example?: { charText: string; pinyinText: string; translation: string }
  note: string | null
  tags: string[]
}

const COLUMNS = ['Hanzi', 'Pinyin', 'Meaning', 'Example', 'Note', 'Tags']

/** One field of HTML. Without quotation marks or tabs, it needs no quoting. */
const toField = (text: string) =>
  text
    .trim()
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll(/\r\n?|\n/g, '<br>')
    .replaceAll('\t', ' ')

/** Anki separates tags with spaces. */
const toTag = (name: string) => toField(name).replaceAll(/\s+/g, '_')

/** A text file for Anki; see https://docs.ankiweb.net/importing/text-files.html */
export function toAnkiFile(words: ExportedWord[]): string {
  const rows = words.map(({ example, ...word }) => [
    toField(word.charText),
    toField(convertPinyinToToneMarks(word.pinyinText) ?? ''),
    toField(word.definitions.join('; ')),
    [
      example?.charText,
      convertPinyinToToneMarks(example?.pinyinText ?? null),
      example?.translation,
    ]
      .map((line) => toField(line ?? ''))
      .filter(Boolean)
      .join('<br>'),
    toField(word.note ?? ''),
    word.tags.map(toTag).join(' '),
  ])
  const lines = [
    '#separator:tab',
    '#html:true',
    `#tags column:${COLUMNS.length}`,
    `#columns:${COLUMNS.join('\t')}`,
    ...rows.map((fields) => fields.join('\t')),
  ]
  return `${lines.join('\n')}\n`
}
