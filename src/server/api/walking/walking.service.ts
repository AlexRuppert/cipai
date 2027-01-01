import englishSigns from '@/assets/data/english-signs.json'
import { mainFirst } from '@/lib/dictionary/meanings'
import type { CardOutline } from '@/lib/flashcard/filter'
import { inPractice } from '@/lib/flashcard/directions'
import { piecesAt, piecesOf, withPinyin } from '@/lib/reader/sentence-parts'
import { findReadings, sentencesWith } from '@/lib/reader/helped-text'
import { joinTokens, tokenRanges } from '@/lib/reader/sentences'
import { sayName } from '@/lib/speech/english/names'
import { spellEnglish, withoutBrackets } from '@/lib/speech/english/signs'
import { toSpokenSigns } from '@/lib/speech/natural/signs'
import { DIFFICULT, matchesFilter } from '@/lib/flashcard/filter'
import { arrangeWords, MAX_ROUND, RECENT_DAYS } from '@/lib/walking/words'
import db from '@/server/db/connection'
import { subDays } from 'date-fns'
import { LibraryService } from '../flashcards/library.service'
import { ReaderTextsService } from '../reader/reader-texts.service'
import { ReaderService } from '../reader/reader.service'
import type { WalkingDto } from './walking.schema'

const MAX_MEANINGS = 2
/** Two long meanings are too much to listen to. */
const MAX_LENGTH = 60

const words = new Map(Object.entries(englishSigns as Record<string, string>))
const spell = (text: string) => spellEnglish(text, (word) => words.get(word))

/** More would not be said at once. */
const MAX_TRANSLATION = 300

/** With Chinese names, which no English list has. Only if it is needed, as some English words look like pinyin. */
function sayTranslation(text: string) {
  if (text.length > MAX_TRANSLATION) return null
  return (
    spell(text) ??
    spellEnglish(text, (word) => words.get(word) ?? sayName(word))
  )
}

/** The first ones that can be said. Null if there is none. */
function sayMeaning(meanings: string[]) {
  let meaning = ''
  for (const text of meanings.map(withoutBrackets)) {
    if (!spell(text)) continue
    const longer = meaning ? `${meaning}, ${text}` : text
    if (meaning && longer.length > MAX_LENGTH) break
    meaning = longer
    if (meaning.split(', ').length >= MAX_MEANINGS) break
  }
  const signs = spell(meaning)
  return signs && { meaning, signs }
}

/** Null if there is no sentence, or something in it that the voice cannot read. */
function saySentence(charText: string | null, pinyinText: string | null) {
  if (!charText) return null
  const { tokens, words } = ReaderService.split(charText)
  const pieces = piecesOf(tokens, words)
  return toSpokenSigns(withPinyin(pieces, pinyinText ?? ''))
}

const lastSeen = ({ directions }: CardOutline) =>
  Math.max(0, ...directions.map(({ lastReview }) => lastReview?.getTime() ?? 0))

/** Words to hear while walking. Changes nothing, as nobody checks the answers. */
export abstract class WalkingService {
  static async round(
    { kind, last = [] }: WalkingDto.Query,
    userId: string,
  ): Promise<WalkingDto.Word[]> {
    const now = new Date()
    const recent = subDays(now, RECENT_DAYS).getTime()
    // least known first, for those that fill up
    const cards = (await LibraryService.find(userId, {}, 'known')).filter(
      // a word that was never asked, or that the user excluded, is no use here
      ({ directions }) => inPractice(directions).some(({ reps }) => reps > 0),
    )
    const due = new Set(LibraryService.dueBy(cards, now))
    const phraseIds = LibraryService.phraseIds(userId)
    const arranged = arrangeWords(
      cards.map((card) => ({
        phraseId: phraseIds.get(card.id)!,
        isHard: card.isHard,
        isForgotten: matchesFilter(card, DIFFICULT),
        isDue: due.has(card),
        isRecent: lastSeen(card) >= recent,
      })),
      kind,
      new Set(last),
    )

    const found: WalkingDto.Word[] = []
    // a few at a time, as nearly all of them can be said
    for (
      let i = 0;
      i < arranged.length && found.length < MAX_ROUND;
      i += MAX_ROUND
    ) {
      const some = arranged.slice(i, i + MAX_ROUND)
      const ids = some.map(({ phraseId }) => phraseId)
      const phrases = await db.query.phrasesTable.findMany({
        where: { id: { in: ids } },
      })
      const byId = new Map(phrases.map((phrase) => [phrase.id, phrase]))
      for (const { phraseId: id, reason } of some) {
        const phrase = byId.get(id)!
        const { charText, pinyinText } = phrase
        const word = toSpokenSigns([{ text: charText, pinyin: pinyinText }])
        const english = sayMeaning(mainFirst(phrase))
        if (!word || !english) continue
        const { exampleCharText, examplePinyinText } = phrase
        const sentence = saySentence(exampleCharText, examplePinyinText)
        const { meaning, signs } = english
        found.push({
          id,
          charText,
          pinyinText,
          meaning,
          reason,
          signs: { word, meaning: signs, sentence },
        })
      }
    }
    return found.slice(0, MAX_ROUND)
  }

  /** The Chinese sentences of a saved text, with what AI said about them. Undefined if the user has no such text. */
  static text(id: number, userId: string): WalkingDto.Text | undefined {
    const text = ReaderTextsService.get(id, userId)
    const help = ReaderTextsService.help(id, userId)
    if (!text || !help) return undefined
    const { tokens, words } = ReaderService.split(text.content)
    const all = sentencesWith(
      joinTokens(tokens),
      new Map(help.explanations.map((e) => [e.sentence, e.explanation])),
    )
    const readings = findReadings(all, tokens, tokenRanges(tokens))
    const read = words.map(
      (word, i) => word && { pinyinText: readings.get(i) ?? word.pinyinText },
    )
    const chinese = all.filter(({ isChinese }) => isChinese)
    const sentences = chinese.flatMap(({ range, text, explanation }) => {
      const signs = toSpokenSigns(piecesAt(tokens, read, range))
      if (!signs) return []
      const translation = explanation?.translation ?? null
      return {
        start: range[0],
        text,
        translation,
        signs: {
          text: signs,
          translation: translation && sayTranslation(translation),
        },
      }
    })
    return { sentences, leftOut: chinese.length - sentences.length }
  }
}
