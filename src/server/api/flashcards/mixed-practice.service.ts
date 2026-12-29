import { DIFFICULT, matchesFilter } from '@/lib/flashcard/filter'
import { shareMeaning } from '@/lib/dictionary/synonyms'
import { findSimilar } from '@/lib/flashcard/similar-words'
import { isBasicWord } from '@/lib/grammar/grammar'
import { confusedTexts, pairKey, stateOf } from '@/lib/mix-ups/mix-ups'
import { WORDS_IN_ROUND } from '@/lib/mixed-practice/plan'
import { shuffle } from '@/lib/training/certainty'
import { TrainingService } from '../training/training.service'
import { describeWords, knownMaterial } from './ai-material'
import type { MixedPracticeDto, MixedPracticeInput } from './flashcards.schema'
import { LibraryService } from './library.service'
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
    const wanted = await MixedPracticeService.wanted(wishes, userId, own)
    const candidates = wanted.slice(0, WORDS_IN_ROUND * VARIETY)

    // a word that is mixed up with another one comes first, for the duel
    const similar = shuffle(candidates).flatMap((word) => {
      const others = met.filter(
        ({ charText }) => charText !== word.charText && !isBasicWord(charText),
      )
      return findSimilar(word, others).map((similar) => ({ word, similar }))
    })
    // what the user really confused is worth a duel, however well the words are known
    const alike = [
      ...MixedPracticeService.confused(wanted, met, userId),
      ...similar,
    ]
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

  private static confused(
    wanted: LibraryWord[],
    met: LibraryWord[],
    userId: string,
  ) {
    const mixUps = TrainingService.mixUps(userId)
    const confusedWith = confusedTexts(mixUps)
    const byText = new Map(met.map((word) => [word.charText, word]))
    // a pair that was confused only once waits for those that are mix-ups
    return shuffle(wanted)
      .flatMap((word) => {
        const confused = confusedWith(word.charText)
        return confused.flatMap((text) => {
          const similar = byText.get(text)
          const state = stateOf(mixUps[pairKey(word.charText, text)])
          return similar ? [{ word, similar, isOnce: state === 'once' }] : []
        })
      })
      .toSorted((a, b) => Number(a.isOnce) - Number(b.isOnce))
  }

  /**
   * The least known first; if the user chose nothing else, after those often forgotten. What is due
   * is left to its review.
   */
  private static async wanted(
    { source, tagIds }: MixedPracticeInput,
    userId: string,
    own: LibraryWord[],
  ) {
    const found = await LibraryService.find(userId, {}, 'known')
    const cards = PracticeService.notDue(found, new Date())
    const [difficult, others] = [true, false].map((isWanted) =>
      cards.filter((card) => matchesFilter(card, DIFFICULT) === isWanted),
    )
    const byId = new Map(own.map((word) => [word.id, word]))
    const phraseIds = LibraryService.phraseIds(userId)
    const isWanted =
      source === 'suggested'
        ? () => true
        : fromSource({ source, tagIds }, userId)
    const sorted = source === 'suggested' ? [...difficult!, ...others!] : cards
    const words = sorted
      .flatMap(({ id }) => byId.get(phraseIds.get(id) ?? -1) ?? [])
      .filter(({ id, charText }) => !isBasicWord(charText) && isWanted(id))
    // the same Hanzi with another reading would be asked like the same word
    return [...new Map(words.map((word) => [word.charText, word])).values()]
  }
}
