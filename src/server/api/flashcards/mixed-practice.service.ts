import { DIFFICULT, matchesFilter } from '@/lib/flashcard/filter'
import { shareMeaning } from '@/lib/dictionary/synonyms'
import { findSimilar } from '@/lib/flashcard/similar-words'
import { isBasicWord } from '@/lib/grammar/grammar'
import { WORDS_IN_ROUND } from '@/lib/mixed-practice/plan'
import { shuffle } from '@/lib/training/certainty'
import { describeWords, knownMaterial } from './ai-material'
import type { MixedPracticeDto, MixedPracticeInput } from './flashcards.schema'
import { FlashcardsService } from './flashcards.service'
import { ownWords, type LibraryWord } from './own-words'
import { PracticeService } from './practice.service'
import { fromSource } from './word-sources'

/** Chosen from this many times as many, so that the next round has other words. */
const VARIETY = 3
/** Longer entries are sentences that somebody added. */
const MAX_WORD_LENGTH = 4

/** Chooses the words of the user from which AI writes a round of mixed practice. */
export abstract class MixedPracticeService {
  static async choose(
    wishes: MixedPracticeInput,
    userId: string,
  ): Promise<MixedPracticeDto> {
    const own = ownWords(userId).filter(
      ({ charText }) => charText.length <= MAX_WORD_LENGTH,
    )
    const met = own.filter(({ isReviewed, isMarked }) => isReviewed || isMarked)
    const candidates = await MixedPracticeService.candidates(
      wishes,
      userId,
      own,
    )

    // a word that is mixed up with another one comes first, for the duel
    const alike = shuffle(candidates).flatMap((word) => {
      const others = met.filter(
        ({ charText }) => charText !== word.charText && !isBasicWord(charText),
      )
      return findSimilar(word, others).map((similar) => ({ word, similar }))
    })
    const meanings = new Map(
      describeWords(alike.flatMap(({ word, similar }) => [word, similar])).map(
        ({ word, meaning }) => [word, [meaning]],
      ),
    )
    // both would fit if they mean the same, such as 帮助 and 帮忙
    const pair = alike.find(
      ({ word, similar }) =>
        !shareMeaning(
          meanings.get(word.charText)!,
          meanings.get(similar.charText)!,
        ),
    )
    const others = shuffle(candidates).filter(
      ({ charText }) =>
        charText !== pair?.word.charText && charText !== pair?.similar.charText,
    )
    const chosen = [...(pair ? [pair.word] : []), ...others]
    return {
      ...knownMaterial(own),
      words: describeWords(chosen.slice(0, WORDS_IN_ROUND)),
      ...(pair && { similar: describeWords([pair.similar])[0] }),
    }
  }

  /**
   * The least known first; if the user chose nothing else, after those often forgotten. What is due
   * is left to its review.
   */
  private static async candidates(
    { source, tagIds }: MixedPracticeInput,
    userId: string,
    own: LibraryWord[],
  ) {
    const found = await FlashcardsService.find(userId, {}, 'known')
    const cards = PracticeService.notDue(found, new Date())
    const [difficult, others] = [true, false].map((isWanted) =>
      cards.filter((card) => matchesFilter(card, DIFFICULT) === isWanted),
    )
    const byId = new Map(own.map((word) => [word.id, word]))
    const phraseIds = FlashcardsService.phraseIds(userId)
    const isWanted =
      source === 'suggested'
        ? () => true
        : fromSource({ source, tagIds }, userId)
    const sorted = source === 'suggested' ? [...difficult!, ...others!] : cards
    const words = sorted
      .flatMap(({ id }) => byId.get(phraseIds.get(id) ?? -1) ?? [])
      .filter(({ id, charText }) => !isBasicWord(charText) && isWanted(id))
    // the same Hanzi with another reading would be asked like the same word
    return [
      ...new Map(words.map((word) => [word.charText, word])).values(),
    ].slice(0, WORDS_IN_ROUND * VARIETY)
  }
}
