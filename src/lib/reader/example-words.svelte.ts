import { ReaderApi } from '@/lib/api/reader'
import type { ReaderDto } from '@/server/api/reader/reader.schema'
import { wordOf } from './reading'
import {
  charactersOf,
  piecesOf,
  withPinyin,
  type SentencePiece,
} from './sentence-parts'

/**
 * The words of a sentence that comes without them. Single characters until they are found, and if that
 * fails. They change in place, so that a tap on something beside them is not lost.
 */
export class ExampleWords {
  pieces = $state.raw<SentencePiece<ReaderDto.Word>[]>([])

  constructor(text: string, pinyinText: string) {
    this.pieces = charactersOf(text, pinyinText)
    this.#load(text, pinyinText)
  }

  /** Finds the entries too, and keeps the pinyin of the sentence. */
  async #load(text: string, pinyinText: string) {
    const found = await ReaderApi.read(text)
    if (!found) return
    const byId = new Map(found.words.map((word) => [word.id, word]))
    const words = found.tokens.map((token) => wordOf(token, byId, {}))
    this.pieces = withPinyin(piecesOf(found.tokens, words), pinyinText)
  }
}
